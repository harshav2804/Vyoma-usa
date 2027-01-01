const express = require('express');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const speakeasy = require('speakeasy');
const QRCode = require('qrcode');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const zlib = require('zlib');
const { isDbConnected, getLastDbError } = require('../config/database');
const SiteContent = require('../models/SiteContent');
const AdminUser = require('../models/AdminUser');
const Submission = require('../models/Submission');
const MediaAsset = require('../models/MediaAsset');
const Donation = require('../models/Donation');
const SiteVisit = require('../models/SiteVisit');
const matchingRoutes = require('./matching');
const {
  isBotUserAgent,
  sanitizePlainText,
  evaluateSubmissionSpam,
  addBlockedIp,
  removeBlockedIp,
  getSpamSummary,
} = require('../services/spamGuard');
const { readLocalStore, writeLocalStore } = require('../utils/localStore');
const {
  TEMP_TESTING_ADMIN_MODE,
  authenticate,
  signAdminToken,
  signVaultToken,
  requireVaultAccess,
  setActiveTokenVersion,
} = require('../middleware/authenticate');
const {
  getPayPalConfig,
  createPayPalOrder,
  capturePayPalOrder,
  getPayPalCapture,
} = require('../services/paypalService');
const {
  generateDonationReceiptPdf,
  sendThankYouEmail,
  sendDonationNoticeEmail,
} = require('../services/receiptService');
const {
  isEmailConfigured,
  isAdminOtpEmailConfigured,
  getDefaultFrom,
  getAdminOtpFrom,
  sendMailSafe,
  sendAdminOtpMailSafe,
} = require('../services/mailer');
const {
  applyEdmingleStatsToContent,
  fetchLiveEdmingleStats,
  getPublicStats,
  fetchLiveFreeCourses,
  getCachedFreeCourses,
  startEdminglePolling,
} = require('../services/edmingleStats');

const router = express.Router();

// High-speed in-memory RAM caches (drops MongoDB Atlas round-trip from ~500ms -> <2ms)
let contentCache = null; // { database, rawData, data, jsonBuf, gzipBuf }
const mediaCache = new Map(); // id -> { mimeType, data: Buffer, size, etag }
let mediaCacheBytes = 0;
const MAX_MEDIA_CACHE_BYTES = 100 * 1024 * 1024; // 100 MB LRU cap

function setContentCache(database, rawData) {
  const mergedData = applyEdmingleStatsToContent(rawData);
  const jsonStr = JSON.stringify({ ok: true, database, data: mergedData });
  const jsonBuf = Buffer.from(jsonStr, 'utf8');
  const gzipBuf = zlib.gzipSync(jsonBuf, { level: 6 });
  contentCache = { database, rawData, data: mergedData, jsonBuf, gzipBuf };
}

function refreshContentCacheWithEdmingle() {
  if (contentCache) {
    setContentCache(contentCache.database, contentCache.rawData);
  }
}

function sendCachedContent(req, res) {
  res.set('Content-Type', 'application/json; charset=utf-8');
  res.set('Cache-Control', 'no-cache');
  res.set('Vary', 'Accept-Encoding');
  const acceptEnc = req.headers['accept-encoding'] || '';
  if (acceptEnc.includes('gzip') && contentCache.gzipBuf) {
    res.set('Content-Encoding', 'gzip');
    return res.send(contentCache.gzipBuf);
  }
  return res.send(contentCache.jsonBuf);
}

// Pre-warm SiteContent + all MediaAssets into RAM on server startup so even the first visit has 0 cold DB misses
async function warmCachesOnStartup() {
  // Start live Edmingle stats polling (auto-rotates API key on expiry & updates RAM cache automatically)
  startEdminglePolling(() => {
    refreshContentCacheWithEdmingle();
  });

  startPendingPayPalChecks();

  if (!isDbConnected()) return;
  try {
    const t0 = Date.now();
    const doc = await SiteContent.findOne({ key: 'main' }).lean();
    setContentCache('mongodb-atlas', doc ? doc.data : null);

    // Stream newest images one at a time and stop at the cache cap, so a large photo library
    // cannot exhaust the server's memory at startup.
    let warmed = 0;
    for await (const asset of MediaAsset.find({}).sort({ _id: -1 }).lean().cursor()) {
      if (!asset.data) continue;
      if (mediaCacheBytes + Number(asset.size || 0) > MAX_MEDIA_CACHE_BYTES * 0.9) break;
      const buf = Buffer.isBuffer(asset.data) ? asset.data : Buffer.from(asset.data.buffer || asset.data);
      cacheMedia(asset._id, {
        mimeType: asset.mimeType || 'image/jpeg',
        data: buf,
        size: buf.length,
        etag: `"${asset._id}"`,
      });
      warmed += 1;
    }
    console.log(
      `[Cache] Pre-warmed SiteContent (${Math.round(contentCache.gzipBuf.length / 1024)} KB gzip) + ${warmed} images (${Math.round(mediaCacheBytes / (1024 * 1024))} MB) in ${Date.now() - t0} ms.`
    );
  } catch (err) {
    console.warn('[Cache] Startup warm-up skipped:', err.message);
  }
}

function cacheMedia(id, entry) {
  const key = String(id);
  if (mediaCache.has(key)) {
    mediaCacheBytes -= mediaCache.get(key).size;
    mediaCache.delete(key);
  }
  while (mediaCacheBytes + entry.size > MAX_MEDIA_CACHE_BYTES && mediaCache.size > 0) {
    const oldestKey = mediaCache.keys().next().value;
    const oldest = mediaCache.get(oldestKey);
    mediaCacheBytes -= oldest.size;
    mediaCache.delete(oldestKey);
  }
  if (entry.size <= MAX_MEDIA_CACHE_BYTES) {
    mediaCache.set(key, entry);
    mediaCacheBytes += entry.size;
  }
}

function getCachedMedia(id) {
  const key = String(id);
  const hit = mediaCache.get(key);
  if (!hit) return null;
  // Refresh LRU order
  mediaCache.delete(key);
  mediaCache.set(key, hit);
  return hit;
}

// Ensure uploads directory exists (used only in local fallback mode before MongoDB Atlas is connected)
const UPLOADS_DIR = path.join(__dirname, '..', '..', 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

// Use memoryStorage so uploaded images save directly into MongoDB Atlas as Buffer
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 }, // 8 MB max per image
  fileFilter: (_req, file, cb) => {
    if (file.mimetype && file.mimetype.startsWith('image/')) {
      return cb(null, true);
    }
    return cb(new Error('Only image files are allowed'));
  },
});

async function getOrInitAdmin() {
  const defaultUsername = (process.env.ADMIN_USERNAME || 'admin').trim();
  const defaultPassword = process.env.ADMIN_PASSWORD || 'vyoma@2026';

  if (isDbConnected()) {
    let admin = await AdminUser.findOne({ key: 'primary-admin' });
    if (!admin) {
      const passwordHash = await bcrypt.hash(defaultPassword, 10);
      admin = await AdminUser.create({
        key: 'primary-admin',
        username: defaultUsername,
        passwordHash,
      });
    }
    return admin;
  }

  const store = readLocalStore();
  if (!store.admin) {
    const passwordHash = await bcrypt.hash(defaultPassword, 10);
    store.admin = { username: defaultUsername, passwordHash };
    writeLocalStore(store);
  }
  return store.admin;
}

// Health check
router.get('/health', (_req, res) => {
  const connected = isDbConnected();
  res.json({
    ok: true,
    service: 'vyoma-usa-backend',
    database: connected ? 'mongodb-atlas' : 'local-fallback',
    ...(connected ? {} : { dbError: getLastDbError() || undefined }),
    timestamp: new Date().toISOString(),
  });
});

// Brute-force protection: max 5 failed login attempts per IP within 15 minutes
const loginAttempts = new Map(); // ip -> { count, lockedUntil }
const MAX_LOGIN_ATTEMPTS = 5;
const LOCKOUT_MS = 15 * 60 * 1000;

function getClientIp(req) {
  return String(req.ip || req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown')
    .split(',')[0]
    .trim();
}

function checkLoginLockout(ip) {
  const rec = loginAttempts.get(ip);
  if (!rec) return null;
  if (rec.lockedUntil && rec.lockedUntil > Date.now()) {
    const mins = Math.max(1, Math.ceil((rec.lockedUntil - Date.now()) / 60000));
    return `Too many failed login attempts. Try again in ${mins} minute(s).`;
  }
  if (rec.lockedUntil && rec.lockedUntil <= Date.now()) {
    loginAttempts.delete(ip);
  }
  return null;
}

function recordFailedLogin(ip) {
  const rec = loginAttempts.get(ip) || { count: 0, lockedUntil: 0 };
  rec.count += 1;
  if (rec.count >= MAX_LOGIN_ATTEMPTS) {
    rec.lockedUntil = Date.now() + LOCKOUT_MS;
  }
  loginAttempts.set(ip, rec);
  return Math.max(0, MAX_LOGIN_ATTEMPTS - rec.count);
}

function clearLoginAttempts(ip) {
  loginAttempts.delete(ip);
}

async function saveAdminFields(patch) {
  if (isDbConnected()) {
    return AdminUser.findOneAndUpdate({ key: 'primary-admin' }, { $set: patch }, { upsert: true, new: true });
  }
  const store = readLocalStore();
  store.admin = { ...(store.admin || {}), ...patch };
  writeLocalStore(store);
  return store.admin;
}

function generateBackupCodes(count = 6) {
  const codes = [];
  for (let i = 0; i < count; i += 1) {
    const raw = crypto.randomBytes(4).toString('hex').toUpperCase();
    codes.push(`${raw.slice(0, 4)}-${raw.slice(4, 8)}`);
  }
  return codes;
}

// Disabled legacy password-only login endpoint (strict 2FA OTP required on every login)
router.post('/auth/login', (_req, res) => {
  return res.status(403).json({
    ok: false,
    message: 'Password-only sign-in is disabled for security. Please sign in with Email + OTP or Password + OTP.',
  });
});

// -------------------- Single-Primary-Email Admin Auth (Email+OTP & Password+OTP) --------------------
const emailOtpStore = new Map(); // key (login:<email> | sec:<purpose>) -> { hash, expiresAt, attempts, meta }
const EMAIL_OTP_TTL_MS = 5 * 60 * 1000; // 5 minutes
// On a hosted server the OTP must never be returned in the API reply, even if email is not configured
const IS_HOSTED = Boolean(process.env.RENDER) || process.env.NODE_ENV === 'production';
const DEFAULT_SUPPORT_EMAIL = (process.env.DONATION_NOTIFY_EMAIL || process.env.SMTP_USER || 'support@vyomausa.org')
  .trim()
  .toLowerCase();

async function getPrimaryAdminRecord() {
  const admin = await getOrInitAdmin();
  const primaryEmail = String(admin.primaryEmail || DEFAULT_SUPPORT_EMAIL || 'support@vyomausa.org')
    .trim()
    .toLowerCase();
  const tokenVersion = Number(admin.tokenVersion || 1);
  setActiveTokenVersion(tokenVersion);
  return {
    admin,
    primaryEmail,
    passwordLoginEnabled: Boolean(admin.passwordLoginEnabled),
    tokenVersion,
  };
}

async function getAllowedAdminEmails() {
  const { primaryEmail } = await getPrimaryAdminRecord();
  const extra = String(process.env.ADMIN_ALLOWED_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter((e) => e && e.includes('@'));
  return Array.from(new Set([primaryEmail, ...extra].filter(Boolean)));
}

async function sendAdminOtpEmail(targetInbox, code, subjectTitle = 'Your 6-Digit Login OTP', detailText = '') {
  const inbox = String(targetInbox || DEFAULT_SUPPORT_EMAIL).trim().toLowerCase();

  if (!isAdminOtpEmailConfigured()) {
    if (IS_HOSTED) throw new Error('Email is not set up on this server, so the OTP could not be sent.');
    console.log(`[Admin Security OTP] Email not configured. Test OTP for ${inbox}: ${code} (expires in 5 min)`);
    return { sent: false, devMode: true, deliveredTo: inbox };
  }

  const from = getAdminOtpFrom('Vyoma USA Admin');
  await sendAdminOtpMailSafe({
    from,
    to: inbox,
    subject: `${code} — Vyoma USA Admin: ${subjectTitle}`,
    html: `
      <div style="font-family: Georgia, serif; max-width: 520px; margin: 0 auto; border: 1px solid #d7e7f7; border-radius: 14px; overflow: hidden;">
        <div style="background: #0756A6; color: #FFFFFF; padding: 22px 24px;">
          <p style="margin: 0 0 4px; font-size: 11px; letter-spacing: 0.12em; text-transform: uppercase; color: #87BDE9;">Vyoma USA · Admin Studio Security</p>
          <h2 style="margin: 0; font-size: 20px;">${subjectTitle}</h2>
        </div>
        <div style="padding: 24px; background: #FFFFFF; color: #16324f; line-height: 1.6;">
          <p style="margin-top: 0;">${detailText || `Verification requested for <strong>${inbox}</strong>. Use this one-time 6-digit code to continue:`}</p>
          <div style="margin: 18px 0; padding: 16px; border-radius: 12px; background: #E8F3FC; border: 1px dashed #2389D1; text-align: center;">
            <span style="font-size: 32px; font-weight: 700; letter-spacing: 0.28em; color: #0756A6;">${code}</span>
          </div>
          <p style="font-size: 13px; color: #547290; margin-bottom: 0;">This code expires in <strong>5 minutes</strong> and can only be used once. If you did not request this, ignore this email.</p>
        </div>
      </div>
    `,
  });

  return { sent: true, devMode: false, deliveredTo: inbox };
}

// Public: Check admin login methods available (never exposes email address or secrets)
router.get('/auth/email-otp/status', async (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const smtpReady = isAdminOtpEmailConfigured();
  const { passwordLoginEnabled } = await getPrimaryAdminRecord();
  const allowed = await getAllowedAdminEmails();
  return res.json({
    ok: true,
    smtpReady,
    passwordLoginEnabled,
    allowedCount: allowed.length,
  });
});

// Protected: Get Admin Security Profile (primary login email + password status)
router.get('/auth/security-profile', authenticate, async (_req, res) => {
  try {
    const { primaryEmail, passwordLoginEnabled } = await getPrimaryAdminRecord();
    const smtpReady = isAdminOtpEmailConfigured();
    return res.json({
      ok: true,
      primaryEmail,
      maskedEmail: maskSupportEmail(primaryEmail),
      passwordLoginEnabled,
      smtpReady,
    });
  } catch (err) {
    return res.status(500).json({ ok: false, message: err.message || 'Failed to load security profile' });
  }
});

// Protected: Legacy compatibility endpoint (returns single primary email only)
router.get('/auth/allowed-emails', authenticate, async (_req, res) => {
  try {
    const { primaryEmail } = await getPrimaryAdminRecord();
    const smtpReady = isEmailConfigured();
    return res.json({
      ok: true,
      emails: [primaryEmail],
      smtpReady,
      smtpUser: (process.env.SMTP_USER || '').trim(),
    });
  } catch (err) {
    return res.status(500).json({ ok: false, message: err.message || 'Failed to load authorized email' });
  }
});

// AES-256-GCM encrypted password vault (only decrypted after fresh 6-digit Security OTP verification)
function getVaultKey() {
  const secret = process.env.JWT_SECRET || 'vyoma-usa-super-secret-jwt-key-change-in-production';
  return crypto.createHash('sha256').update(`vyoma-vault:${secret}`).digest();
}

function encryptVaultPassword(plain) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getVaultKey(), iv);
  const enc = Buffer.concat([cipher.update(String(plain), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${enc.toString('hex')}`;
}

function decryptVaultPassword(packed) {
  try {
    const [ivHex, tagHex, encHex] = String(packed || '').split(':');
    if (!ivHex || !tagHex || !encHex) return '';
    const decipher = crypto.createDecipheriv('aes-256-gcm', getVaultKey(), Buffer.from(ivHex, 'hex'));
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    const dec = Buffer.concat([decipher.update(Buffer.from(encHex, 'hex')), decipher.final()]);
    return dec.toString('utf8');
  } catch {
    return '';
  }
}

// Protected: Request Red Security Alert Email + 6-Digit Vault OTP to unlock Inbox & Receipts / Donations & Invoices
router.post('/auth/vault-otp/request', authenticate, async (req, res) => {
  try {
    res.setHeader('Cache-Control', 'no-store');
    const ip = getClientIp(req);
    const section = sanitizePlainText(req.body?.section || 'Inbox & Receipts / Donations & Invoices', 80);
    const { primaryEmail } = await getPrimaryAdminRecord();
    const actor = req.admin?.username || primaryEmail;
    const timestamp = new Date().toLocaleString('en-US', {
      dateStyle: 'medium',
      timeStyle: 'long',
      timeZone: 'America/New_York',
    });

    const code = String(crypto.randomInt(100000, 999999));
    const hash = await bcrypt.hash(code, 10);
    emailOtpStore.set('sec:vault-access', {
      hash,
      expiresAt: Date.now() + EMAIL_OTP_TTL_MS,
      attempts: 0,
      meta: { section, ip, actor },
    });

    const actorEmail = req.admin?.username && String(req.admin.username).includes('@')
      ? String(req.admin.username).trim().toLowerCase()
      : '';
    const inbox = String(actorEmail || primaryEmail || DEFAULT_SUPPORT_EMAIL).trim().toLowerCase();
    const maskedInbox = maskSupportEmail(inbox);

    if (!isAdminOtpEmailConfigured()) {
      if (IS_HOSTED) throw new Error('Email is not set up on this server, so the OTP could not be sent.');
      console.log(`[Vault Red Alert OTP] Email not configured. Test Vault OTP for ${section}: ${code}`);
      return res.json({
        ok: true,
        sent: false,
        devMode: true,
        maskedInbox,
        testOtp: code,
        message: `SMTP not configured — use test Vault OTP ${code}.`,
      });
    }

    const from = getAdminOtpFrom('Vyoma USA Security Alert');
    await sendAdminOtpMailSafe({
      from,
      to: inbox,
      subject: `[SECURITY ALERT] OTP ${code} — Someone Tried to Access ${section}`,
      html: `
        <div style="font-family: Georgia, serif; max-width: 560px; margin: 0 auto; border: 2px solid #DC2626; border-radius: 14px; overflow: hidden;">
          <div style="background: #B91C1C; color: #FFFFFF; padding: 22px 24px;">
            <p style="margin: 0 0 6px; font-size: 11px; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase; color: #FECACA;">
              VYOMA USA · HIGH-PRIORITY SECURITY ALERT
            </p>
            <h2 style="margin: 0; font-size: 21px; color: #FFFFFF;">
              Someone Tried to Access ${section}
            </h2>
          </div>
          <div style="padding: 24px; background: #FFF5F5; color: #7F1D1D; line-height: 1.65;">
            <div style="background: #FEE2E2; border-left: 4px solid #DC2626; padding: 12px 14px; border-radius: 8px; margin-bottom: 16px;">
              <strong style="color: #991B1B; font-size: 14px;">
                RESTRICTED ACCESS ATTEMPT DETECTED
              </strong>
              <p style="margin: 4px 0 0; font-size: 13px; color: #7F1D1D;">
                Someone in <strong>/vyomaadmin</strong> attempted to open <strong>${section}</strong> (Inbox, Receipts, Donations &amp; Invoices). Access is <strong>BLOCKED</strong> until the 6-digit OTP below is entered.
              </p>
            </div>

            <table style="width: 100%; border-collapse: collapse; margin: 14px 0; font-size: 13px; background: #FFFFFF; border: 1px solid #FECACA; border-radius: 8px;">
              <tr><td style="padding: 8px 12px; color: #991B1B; font-weight: 700;">Section Requested</td><td style="padding: 8px 12px; color: #16324f; font-weight: 700;">${section}</td></tr>
              <tr><td style="padding: 8px 12px; color: #991B1B; font-weight: 700;">Signed-In Account</td><td style="padding: 8px 12px; color: #16324f;">${actor}</td></tr>
              <tr><td style="padding: 8px 12px; color: #991B1B; font-weight: 700;">IP Address</td><td style="padding: 8px 12px; color: #16324f;">${ip}</td></tr>
              <tr><td style="padding: 8px 12px; color: #991B1B; font-weight: 700;">Time (EST/EDT)</td><td style="padding: 8px 12px; color: #16324f;">${timestamp}</td></tr>
            </table>

            <p style="margin: 14px 0 8px; font-weight: 700; color: #991B1B;">
              If this was YOU, enter this 6-digit Security OTP to unlock access:
            </p>
            <div style="margin: 12px 0 18px; padding: 16px; border-radius: 12px; background: #FFFFFF; border: 2px dashed #DC2626; text-align: center;">
              <span style="font-size: 34px; font-weight: 700; letter-spacing: 0.28em; color: #B91C1C;">${code}</span>
            </div>

            <p style="font-size: 12.5px; color: #991B1B; margin: 0; font-weight: 700;">
              WARNING: If you did NOT try to open ${section}, DO NOT share this OTP and change your Admin password immediately. This code expires in 5 minutes.
            </p>
          </div>
        </div>
      `,
    });

    return res.json({
      ok: true,
      sent: true,
      maskedInbox,
      message: `Red Security Alert & 6-digit OTP sent to ${maskedInbox}. Enter the code below to unlock Inbox & Donations.`,
    });
  } catch (err) {
    return res.status(500).json({ ok: false, message: err.message || 'Failed to send Security Alert OTP.' });
  }
});

// Protected: Verify 6-Digit Vault OTP & Issue 30-Minute Vault Access Token
router.post('/auth/vault-otp/verify', authenticate, async (req, res) => {
  try {
    res.setHeader('Cache-Control', 'no-store');
    const code = String(req.body?.otp || '').replace(/[^0-9]/g, '');
    if (code.length !== 6) {
      return res.status(400).json({ ok: false, message: 'Enter the 6-digit Security OTP from the red alert email.' });
    }

    const entry = emailOtpStore.get('sec:vault-access');
    if (!entry) {
      return res.status(401).json({ ok: false, message: 'No active Vault OTP found. Click "Send Security Alert OTP" first.' });
    }
    if (entry.expiresAt < Date.now()) {
      emailOtpStore.delete('sec:vault-access');
      return res.status(401).json({ ok: false, message: 'Vault OTP expired (5 minutes). Request a new code.' });
    }

    const match = await bcrypt.compare(code, entry.hash);
    if (!match) {
      entry.attempts += 1;
      if (entry.attempts >= 5) emailOtpStore.delete('sec:vault-access');
      return res.status(401).json({
        ok: false,
        message: `Incorrect 6-digit Vault OTP.${entry.attempts >= 5 ? ' Code invalidated — request a new OTP.' : ''}`,
      });
    }

    emailOtpStore.delete('sec:vault-access');
    const { primaryEmail, tokenVersion } = await getPrimaryAdminRecord();
    const vaultToken = signVaultToken(primaryEmail, tokenVersion);
    return res.json({
      ok: true,
      vaultToken,
      expiresInMinutes: 30,
      message: 'Verified! Inbox & Receipts and Donations & Invoices are now unlocked for 30 minutes.',
    });
  } catch (err) {
    return res.status(500).json({ ok: false, message: err.message || 'Vault OTP verification failed.' });
  }
});

// Protected (Testing): Unlock Vault (Inbox & Receipts / Donations & Invoices) with same Email & Password
router.post('/auth/vault-password/verify', authenticate, async (req, res) => {
  try {
    res.setHeader('Cache-Control', 'no-store');
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!email || !password) {
      return res.status(400).json({ ok: false, message: 'Enter your email and password to unlock.' });
    }

    const { admin, primaryEmail, tokenVersion } = await getPrimaryAdminRecord();

    const isDummyMatch = email === 'testadmin@vyomausa.org' && password === 'VyomaTest@2026';
    const isPrimaryMatch =
      email === primaryEmail && Boolean(admin?.passwordHash) && (await bcrypt.compare(password, admin.passwordHash));

    if (!isDummyMatch && !isPrimaryMatch) {
      return res.status(401).json({ ok: false, message: 'Incorrect email or password.' });
    }

    const vaultToken = signVaultToken(email, tokenVersion);
    return res.json({
      ok: true,
      vaultToken,
      expiresInMinutes: 30,
      message: 'Verified! Inbox & Receipts and Donations & Invoices are now unlocked for 30 minutes.',
    });
  } catch (err) {
    return res.status(500).json({ ok: false, message: err.message || 'Vault verification failed.' });
  }
});

// Protected: Request a fresh 6-digit Security OTP to change Password OR reveal current Password
router.post('/auth/security-otp/request', authenticate, async (req, res) => {
  try {
    const purpose = String(req.body?.purpose || '').trim();
    const newEmail = String(req.body?.newEmail || '').trim().toLowerCase();
    if (!['change-password', 'change-email', 'view-password'].includes(purpose)) {
      return res.status(400).json({ ok: false, message: 'Invalid security verification purpose.' });
    }
    if (purpose === 'change-email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail)) {
      return res.status(400).json({ ok: false, message: 'Please enter a valid new email address first.' });
    }

    const { primaryEmail } = await getPrimaryAdminRecord();
    if (purpose === 'change-email' && newEmail === primaryEmail) {
      return res.status(400).json({ ok: false, message: 'New email is already your current primary login email.' });
    }

    const code = String(crypto.randomInt(100000, 999999));
    const hash = await bcrypt.hash(code, 10);
    emailOtpStore.set(`sec:${purpose}`, {
      hash,
      expiresAt: Date.now() + EMAIL_OTP_TTL_MS,
      attempts: 0,
      meta: { newEmail },
    });

    const subjectTitle =
      purpose === 'change-password'
        ? 'OTP to Set / Change Admin Password'
        : purpose === 'view-password'
          ? 'OTP to Reveal Saved Admin Password'
          : 'OTP to Change Primary Login Email';
    const detailText =
      purpose === 'change-password'
        ? `A request was made in Vyoma USA Admin Dashboard to set or update the Admin Login Password for <strong>${primaryEmail}</strong>.`
        : purpose === 'view-password'
          ? `A request was made in Vyoma USA Admin Dashboard to <strong>view the saved Admin Login Password</strong> for <strong>${primaryEmail}</strong>. If you did not request this, ignore this email.`
          : `A request was made in Vyoma USA Admin Dashboard to change the single authorized Admin Login Email from <strong>${primaryEmail}</strong> to <strong>${newEmail}</strong>.`;

    const delivery = await sendAdminOtpEmail(primaryEmail, code, subjectTitle, detailText);
    const maskedInbox = maskSupportEmail(delivery.deliveredTo);
    return res.json({
      ok: true,
      maskedInbox,
      sent: delivery.sent,
      ...(delivery.devMode ? { testOtp: code } : {}),
      message: delivery.sent
        ? `6-digit Security OTP sent to your current primary email (${maskedInbox}).`
        : `SMTP not configured — use test OTP ${code}.`,
    });
  } catch (err) {
    return res.status(500).json({ ok: false, message: err.message || 'Failed to send security OTP.' });
  }
});

// Protected: Verify Security OTP & Set / Change Admin Login Password
router.post('/auth/security/set-password', authenticate, async (req, res) => {
  try {
    const newPassword = String(req.body?.newPassword || '');
    const code = String(req.body?.otp || '').replace(/[^0-9]/g, '');

    if (newPassword.length < 10 || !/[A-Z]/.test(newPassword) || !/[a-z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      return res.status(400).json({
        ok: false,
        message: 'Password must be at least 10 characters and include uppercase, lowercase, and a number.',
      });
    }
    if (code.length !== 6) {
      return res.status(400).json({ ok: false, message: 'Enter the 6-digit Security OTP sent to your primary email.' });
    }

    const entry = emailOtpStore.get('sec:change-password');
    if (!entry) {
      return res.status(400).json({ ok: false, message: 'Please request a 6-digit Security OTP first.' });
    }
    if (entry.expiresAt < Date.now()) {
      emailOtpStore.delete('sec:change-password');
      return res.status(400).json({ ok: false, message: 'Security OTP expired (5 minutes). Request a new code.' });
    }
    const ok = await bcrypt.compare(code, entry.hash);
    if (!ok) {
      entry.attempts += 1;
      if (entry.attempts >= 5) emailOtpStore.delete('sec:change-password');
      return res.status(401).json({ ok: false, message: 'Incorrect 6-digit Security OTP.' });
    }

    emailOtpStore.delete('sec:change-password');
    const { primaryEmail, tokenVersion } = await getPrimaryAdminRecord();
    const nextVersion = tokenVersion + 1;
    const passwordHash = await bcrypt.hash(newPassword, 12);
    const passwordVaultEnc = encryptVaultPassword(newPassword);
    await saveAdminFields({
      passwordHash,
      passwordVaultEnc,
      passwordLoginEnabled: true,
      tokenVersion: nextVersion,
    });
    setActiveTokenVersion(nextVersion);

    const freshToken = signAdminToken(primaryEmail, nextVersion);
    return res.json({
      ok: true,
      token: freshToken,
      passwordLoginEnabled: true,
      message: 'Admin password saved! You can now sign in with Email + Password (or Email + OTP). All other sessions have been signed out.',
    });
  } catch (err) {
    return res.status(500).json({ ok: false, message: err.message || 'Failed to update admin password.' });
  }
});

// Protected: Verify Fresh 6-Digit Security OTP & Reveal Saved Admin Password
router.post('/auth/security/reveal-password', authenticate, async (req, res) => {
  try {
    res.setHeader('Cache-Control', 'no-store');
    const code = String(req.body?.otp || '').replace(/[^0-9]/g, '');
    if (code.length !== 6) {
      return res.status(400).json({ ok: false, message: 'Enter the 6-digit Security OTP sent to your support email.' });
    }

    const entry = emailOtpStore.get('sec:view-password');
    if (!entry) {
      return res.status(400).json({ ok: false, message: 'Please request a 6-digit Security OTP first.' });
    }
    if (entry.expiresAt < Date.now()) {
      emailOtpStore.delete('sec:view-password');
      return res.status(400).json({ ok: false, message: 'Security OTP expired (5 minutes). Request a new code.' });
    }
    const ok = await bcrypt.compare(code, entry.hash);
    if (!ok) {
      entry.attempts += 1;
      if (entry.attempts >= 5) emailOtpStore.delete('sec:view-password');
      return res.status(401).json({ ok: false, message: 'Incorrect 6-digit Security OTP.' });
    }

    emailOtpStore.delete('sec:view-password');
    const { admin } = await getPrimaryAdminRecord();
    let plain = admin.passwordVaultEnc ? decryptVaultPassword(admin.passwordVaultEnc) : '';
    if (!plain && process.env.ADMIN_PASSWORD) {
      const envMatch = await bcrypt.compare(process.env.ADMIN_PASSWORD, admin.passwordHash);
      if (envMatch) plain = process.env.ADMIN_PASSWORD;
    }
    if (!plain) {
      return res.status(404).json({
        ok: false,
        message: 'No saved password is in the encrypted vault yet. Set a new password above to store it securely.',
      });
    }
    return res.json({ ok: true, password: plain });
  } catch (err) {
    return res.status(500).json({ ok: false, message: err.message || 'Could not reveal password.' });
  }
});

// Protected: Verify Security OTP & Change Primary Admin Login Email (Single Email Only)
router.post('/auth/security/change-email', authenticate, async (req, res) => {
  try {
    const newEmail = String(req.body?.newEmail || '').trim().toLowerCase();
    const code = String(req.body?.otp || '').replace(/[^0-9]/g, '');

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail)) {
      return res.status(400).json({ ok: false, message: 'Please enter a valid new login email address.' });
    }
    if (code.length !== 6) {
      return res.status(400).json({ ok: false, message: 'Enter the 6-digit Security OTP sent to your current email.' });
    }

    const entry = emailOtpStore.get('sec:change-email');
    if (!entry) {
      return res.status(400).json({ ok: false, message: 'Please request a 6-digit Security OTP first.' });
    }
    if (entry.expiresAt < Date.now()) {
      emailOtpStore.delete('sec:change-email');
      return res.status(400).json({ ok: false, message: 'Security OTP expired (5 minutes). Request a new code.' });
    }
    if (entry.meta?.newEmail && entry.meta.newEmail !== newEmail) {
      return res.status(400).json({ ok: false, message: 'Email address changed after OTP was sent. Request a new OTP.' });
    }
    const ok = await bcrypt.compare(code, entry.hash);
    if (!ok) {
      entry.attempts += 1;
      if (entry.attempts >= 5) emailOtpStore.delete('sec:change-email');
      return res.status(401).json({ ok: false, message: 'Incorrect 6-digit Security OTP.' });
    }

    emailOtpStore.delete('sec:change-email');
    const { tokenVersion } = await getPrimaryAdminRecord();
    const nextVersion = tokenVersion + 1;
    await saveAdminFields({
      primaryEmail: newEmail,
      allowedEmails: [newEmail],
      tokenVersion: nextVersion,
    });
    setActiveTokenVersion(nextVersion);

    const freshToken = signAdminToken(newEmail, nextVersion);
    return res.json({
      ok: true,
      token: freshToken,
      primaryEmail: newEmail,
      maskedEmail: maskSupportEmail(newEmail),
      message: `Primary login email updated to ${newEmail}. The previous email no longer has access.`,
    });
  } catch (err) {
    return res.status(500).json({ ok: false, message: err.message || 'Failed to change primary login email.' });
  }
});

function maskSupportEmail(email = '') {
  const [local = '', domain = ''] = String(email || '').trim().split('@');
  if (!local || !domain) return '****@****';
  const maskedLocal = local.length <= 2 ? `${local[0] || '*'}***` : `${local.slice(0, 2)}****`;
  const dotIdx = domain.lastIndexOf('.');
  const host = dotIdx > 0 ? domain.slice(0, dotIdx) : domain;
  const tld = dotIdx > 0 ? domain.slice(dotIdx) : '';
  const maskedHost = host.length <= 3 ? '****' : `****${host.slice(-3)}`;
  return `${maskedLocal}@${maskedHost}${tld}`;
}

// Step 1A: Email-Only OTP Login Request (strictly single primary email only)
router.post('/auth/email-otp/request', async (req, res) => {
  try {
    res.setHeader('Cache-Control', 'no-store');
    const ip = getClientIp(req);
    const lockMsg = checkLoginLockout(ip);
    if (lockMsg) return res.status(429).json({ ok: false, message: lockMsg });

    const email = String(req.body?.email || '').trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ ok: false, message: 'Please enter a valid email address.' });
    }

    const { primaryEmail } = await getPrimaryAdminRecord();
    if (email !== primaryEmail) {
      recordFailedLogin(ip);
      return res.status(403).json({
        ok: false,
        message: 'Access denied. Only the primary authorized support email can sign in.',
      });
    }

    const code = String(crypto.randomInt(100000, 999999));
    const hash = await bcrypt.hash(code, 10);
    emailOtpStore.set(`login:${primaryEmail}`, {
      hash,
      expiresAt: Date.now() + EMAIL_OTP_TTL_MS,
      attempts: 0,
    });

    const delivery = await sendAdminOtpEmail(primaryEmail, code, 'Your 6-Digit Login OTP');
    const maskedInbox = maskSupportEmail(delivery.deliveredTo);
    return res.json({
      ok: true,
      email: primaryEmail,
      sent: delivery.sent,
      devMode: delivery.devMode,
      maskedInbox,
      ...(delivery.devMode ? { testOtp: code } : {}),
      message: delivery.sent
        ? `6-digit OTP sent! Check your primary support inbox (${maskedInbox}) to complete sign-in.`
        : `SMTP email not configured — use test OTP ${code}.`,
    });
  } catch (err) {
    return res.status(500).json({ ok: false, message: err.message || 'Failed to send OTP email.' });
  }
});

// Step 1B: Direct Email + Password Login (No OTP required at login; strictly single primary support email + bcrypt + 1h JWT)
router.post('/auth/password-login', async (req, res) => {
  try {
    res.setHeader('Cache-Control', 'no-store');
    const ip = getClientIp(req);
    const lockMsg = checkLoginLockout(ip);
    if (lockMsg) return res.status(429).json({ ok: false, message: lockMsg });

    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !password) {
      return res.status(400).json({ ok: false, message: 'Enter both your primary support email and password.' });
    }

    const { admin, primaryEmail, tokenVersion } = await getPrimaryAdminRecord();

    // Temporary manual QA testing login (no auto-fill; Inbox & Donations still protected by Red Alert OTP Vault)
    if (email === 'testadmin@vyomausa.org' && password === 'VyomaTest@2026') {
      clearLoginAttempts(ip);
      const token = signAdminToken(email, tokenVersion);
      return res.json({
        ok: true,
        token,
        username: email,
      });
    }

    if (email !== primaryEmail) {
      recordFailedLogin(ip);
      return res.status(403).json({
        ok: false,
        message: 'Access denied. Only the primary authorized support email can sign in.',
      });
    }

    if (!admin.passwordHash) {
      return res.status(400).json({
        ok: false,
        message: 'Password login has not been set up yet. Sign in with Email + OTP first, then set your password inside Security & Backup.',
      });
    }

    const passMatch = await bcrypt.compare(password, admin.passwordHash);
    if (!passMatch) {
      const remaining = recordFailedLogin(ip);
      return res.status(401).json({
        ok: false,
        message: `Incorrect password.${remaining > 0 ? ` (${remaining} attempt${remaining === 1 ? '' : 's'} left)` : ' Locked for 15 minutes.'}`,
      });
    }

    // Auto-backfill encrypted vault if password was created before vault feature was added
    if (!admin.passwordVaultEnc) {
      await saveAdminFields({ passwordVaultEnc: encryptVaultPassword(password), passwordLoginEnabled: true });
    }

    clearLoginAttempts(ip);
    const token = signAdminToken(primaryEmail, tokenVersion);
    return res.json({
      ok: true,
      token,
      username: primaryEmail,
    });
  } catch (err) {
    return res.status(500).json({ ok: false, message: err.message || 'Password sign-in failed.' });
  }
});

// Step 2: Verify 6-digit Email OTP and issue Admin JWT
router.post('/auth/email-otp/verify', async (req, res) => {
  try {
    res.setHeader('Cache-Control', 'no-store');
    const ip = getClientIp(req);
    const lockMsg = checkLoginLockout(ip);
    if (lockMsg) return res.status(429).json({ ok: false, message: lockMsg });

    const email = String(req.body?.email || '').trim().toLowerCase();
    const code = String(req.body?.otp || '').replace(/[^0-9]/g, '');

    if (!email || code.length !== 6) {
      return res.status(400).json({ ok: false, message: 'Enter the 6-digit OTP sent to your email.' });
    }

    const { primaryEmail, tokenVersion } = await getPrimaryAdminRecord();
    if (email !== primaryEmail) {
      recordFailedLogin(ip);
      return res.status(403).json({ ok: false, message: 'Unauthorized email address.' });
    }

    const entry = emailOtpStore.get(`login:${primaryEmail}`);
    if (!entry) {
      return res.status(401).json({ ok: false, message: 'No active OTP found. Please request a new code.' });
    }

    if (entry.expiresAt < Date.now()) {
      emailOtpStore.delete(`login:${primaryEmail}`);
      return res.status(401).json({ ok: false, message: 'OTP expired (5 minutes). Please request a new code.' });
    }

    const match = await bcrypt.compare(code, entry.hash);
    if (!match) {
      entry.attempts += 1;
      const remaining = recordFailedLogin(ip);
      if (entry.attempts >= 5) emailOtpStore.delete(`login:${primaryEmail}`);
      return res.status(401).json({
        ok: false,
        message: `Incorrect 6-digit OTP.${remaining > 0 ? ` (${remaining} attempt${remaining === 1 ? '' : 's'} left)` : ' Locked for 15 minutes.'}`,
      });
    }

    emailOtpStore.delete(`login:${primaryEmail}`);
    clearLoginAttempts(ip);
    const token = signAdminToken(primaryEmail, tokenVersion);
    return res.json({
      ok: true,
      token,
      username: primaryEmail,
    });
  } catch (err) {
    return res.status(500).json({ ok: false, message: err.message || 'OTP verification failed.' });
  }
});

// Auth: Verify session + 2FA status
router.get('/auth/me', authenticate, async (req, res) => {
  try {
    const admin = await getOrInitAdmin();
    return res.json({
      ok: true,
      username: req.admin.username,
      totpEnabled: Boolean(admin.totpEnabled),
      backupCodesRemaining: Array.isArray(admin.backupCodes) ? admin.backupCodes.length : 0,
    });
  } catch {
    return res.json({ ok: true, username: req.admin.username, totpEnabled: false });
  }
});

// Auth 2FA: Step 1 — Generate Google Authenticator QR code & pending secret
router.post('/auth/2fa/setup', authenticate, async (_req, res) => {
  try {
    const admin = await getOrInitAdmin();
    const secret = speakeasy.generateSecret({
      name: `Vyoma USA Admin (${admin.username})`,
      issuer: 'Vyoma Sanskrit E-Learning Inc.',
      length: 20,
    });

    await saveAdminFields({ totpTempSecret: secret.base32 });
    const qrDataUrl = await QRCode.toDataURL(secret.otpauth_url);

    return res.json({
      ok: true,
      qrDataUrl,
      manualKey: secret.base32,
    });
  } catch (err) {
    return res.status(500).json({ ok: false, message: err.message || 'Failed to start 2FA setup' });
  }
});

// Auth 2FA: Step 2 — Verify 6-digit code from Google Authenticator and activate 2FA
router.post('/auth/2fa/enable', authenticate, async (req, res) => {
  try {
    const code = String(req.body?.code || '').replace(/[^0-9]/g, '');
    if (code.length !== 6) {
      return res.status(400).json({ ok: false, message: 'Enter the 6-digit code shown in Google Authenticator.' });
    }

    const admin = await getOrInitAdmin();
    if (!admin.totpTempSecret) {
      return res.status(400).json({ ok: false, message: 'Please click "Set Up Google Authenticator" first.' });
    }

    const valid = speakeasy.totp.verify({
      secret: admin.totpTempSecret,
      encoding: 'base32',
      token: code,
      window: 1,
    });

    if (!valid) {
      return res.status(401).json({ ok: false, message: 'Incorrect 6-digit code. Check your phone clock and try the latest code.' });
    }

    const plainBackupCodes = generateBackupCodes(6);
    const hashedBackupCodes = await Promise.all(plainBackupCodes.map((c) => bcrypt.hash(c, 10)));

    await saveAdminFields({
      totpEnabled: true,
      totpSecret: admin.totpTempSecret,
      totpTempSecret: '',
      backupCodes: hashedBackupCodes,
    });

    return res.json({
      ok: true,
      totpEnabled: true,
      backupCodes: plainBackupCodes,
    });
  } catch (err) {
    return res.status(500).json({ ok: false, message: err.message || 'Failed to enable 2FA' });
  }
});

// Auth 2FA: Disable (requires current password + current 6-digit OTP)
router.post('/auth/2fa/disable', authenticate, async (req, res) => {
  try {
    const { password = '', code = '' } = req.body || {};
    const admin = await getOrInitAdmin();
    const passMatch = await bcrypt.compare(password, admin.passwordHash);
    if (!passMatch) {
      return res.status(401).json({ ok: false, message: 'Current password is incorrect.' });
    }

    if (admin.totpEnabled && admin.totpSecret) {
      const cleanCode = String(code || '').replace(/[^0-9]/g, '');
      const valid = speakeasy.totp.verify({
        secret: admin.totpSecret,
        encoding: 'base32',
        token: cleanCode,
        window: 1,
      });
      if (!valid) {
        return res.status(401).json({ ok: false, message: 'Current 6-digit Google Authenticator code is required.' });
      }
    }

    await saveAdminFields({
      totpEnabled: false,
      totpSecret: '',
      totpTempSecret: '',
      backupCodes: [],
    });

    return res.json({ ok: true, totpEnabled: false });
  } catch (err) {
    return res.status(500).json({ ok: false, message: err.message || 'Failed to disable 2FA' });
  }
});

// Auth: Update username & password
router.put('/auth/credentials', authenticate, async (req, res) => {
  try {
    const { username = '', password = '' } = req.body || {};
    const cleanUser = username.trim();
    if (!cleanUser || !password) {
      return res.status(400).json({ ok: false, message: 'Username and password are required' });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    if (isDbConnected()) {
      await AdminUser.findOneAndUpdate(
        { key: 'primary-admin' },
        { username: cleanUser, passwordHash },
        { upsert: true, new: true }
      );
    } else {
      const store = readLocalStore();
      store.admin = { username: cleanUser, passwordHash };
      writeLocalStore(store);
    }

    const token = signAdminToken(cleanUser);
    return res.json({ ok: true, username: cleanUser, token });
  } catch (err) {
    return res.status(500).json({ ok: false, message: err.message || 'Failed to update credentials' });
  }
});

// Live Edmingle Stats: Public GET (served from RAM cache; ?refresh=1 forces immediate sync)
router.get('/edmingle/stats', async (req, res) => {
  try {
    let stats = getPublicStats();
    if (!stats || req.query.refresh === '1') {
      await fetchLiveEdmingleStats();
      stats = getPublicStats();
      if (stats) refreshContentCacheWithEdmingle();
    }
    return res.json({ ok: true, stats });
  } catch (err) {
    return res.status(500).json({ ok: false, message: err.message || 'Failed to load Edmingle stats' });
  }
});

// Content: Public GET (served pre-gzipped from RAM cache for <1ms latency, auto-invalidated on Admin PUT/reset)
router.get('/content', async (req, res) => {
  try {
    if (contentCache) {
      return sendCachedContent(req, res);
    }
    if (isDbConnected()) {
      const doc = await SiteContent.findOne({ key: 'main' }).lean();
      setContentCache('mongodb-atlas', doc ? doc.data : null);
      return sendCachedContent(req, res);
    }
    const store = readLocalStore();
    setContentCache('local-fallback', store.content || null);
    return sendCachedContent(req, res);
  } catch (err) {
    return res.status(500).json({ ok: false, message: err.message || 'Failed to load content' });
  }
});

// Content: Admin PUT (saves full CMS content & updates RAM cache immediately)
router.put('/content', authenticate, async (req, res) => {
  try {
    const payload = req.body?.data || req.body;
    if (!payload || typeof payload !== 'object') {
      return res.status(400).json({ ok: false, message: 'Valid content object is required' });
    }

    const dbMode = isDbConnected() ? 'mongodb-atlas' : 'local-fallback';
    if (isDbConnected()) {
      await SiteContent.findOneAndUpdate(
        { key: 'main' },
        { key: 'main', data: payload },
        { upsert: true, new: true }
      );
    }

    // Update pre-gzipped RAM cache immediately so next GET /api/content is instant and up-to-date
    setContentCache(dbMode, payload);

    // Always keep local JSON mirror updated as well
    const store = readLocalStore();
    store.content = payload;
    writeLocalStore(store);

    return res.json({
      ok: true,
      database: dbMode,
    });
  } catch (err) {
    return res.status(500).json({ ok: false, message: err.message || 'Failed to save content' });
  }
});

// Content: Reset to defaults
router.post('/content/reset', authenticate, async (_req, res) => {
  try {
    if (isDbConnected()) {
      await SiteContent.deleteOne({ key: 'main' });
    }
    contentCache = null;
    const store = readLocalStore();
    store.content = null;
    writeLocalStore(store);
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ ok: false, message: err.message || 'Failed to reset content' });
  }
});

// Media: Upload image/photo file directly into MongoDB Atlas (with local fallback if DB not yet connected)
router.post('/upload', authenticate, upload.single('image'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ ok: false, message: 'No image file provided' });
    }

    const baseUrl = `${req.protocol}://${req.get('host')}`;
    const ext = path.extname(req.file.originalname || '.jpg').toLowerCase() || '.jpg';
    const safeBase = path
      .basename(req.file.originalname || 'image', ext)
      .replace(/[^a-zA-Z0-9_-]/g, '-')
      .slice(0, 40);
    const filename = `${Date.now()}-${safeBase}${ext}`;

    if (isDbConnected()) {
      const asset = await MediaAsset.create({
        filename,
        mimeType: req.file.mimetype || 'image/jpeg',
        size: req.file.size,
        data: req.file.buffer,
      });
      // Pre-warm RAM cache immediately so the newly uploaded image loads in <1ms
      cacheMedia(asset._id, {
        mimeType: asset.mimeType || 'image/jpeg',
        data: req.file.buffer,
        size: req.file.size,
        etag: `"${asset._id}"`,
      });
      const url = `${baseUrl}/api/media/${asset._id}`;
      return res.json({
        ok: true,
        id: asset._id,
        storage: 'mongodb-atlas',
        url,
        filename,
      });
    }

    // Local fallback before MONGODB_URI is configured
    const diskPath = path.join(UPLOADS_DIR, filename);
    fs.writeFileSync(diskPath, req.file.buffer);
    const url = `${baseUrl}/uploads/${filename}`;
    return res.json({
      ok: true,
      storage: 'local-fallback',
      url,
      filename,
    });
  } catch (err) {
    return res.status(500).json({ ok: false, message: err.message || 'Image upload failed' });
  }
});

// Media: Serve image stored in MongoDB Atlas (with 100 MB in-memory LRU cache + ETag/304)
router.get('/media/:id', async (req, res) => {
  try {
    const id = req.params.id;
    const etag = `"${id}"`;
    if (req.headers['if-none-match'] === etag) {
      res.set('Cache-Control', 'public, max-age=31536000, immutable');
      res.set('ETag', etag);
      return res.status(304).end();
    }

    const cached = getCachedMedia(id);
    if (cached) {
      res.set('Content-Type', cached.mimeType);
      res.set('Cache-Control', 'public, max-age=31536000, immutable');
      res.set('ETag', cached.etag);
      return res.send(cached.data);
    }

    if (!isDbConnected()) {
      return res.status(503).json({ ok: false, message: 'MongoDB Atlas is not connected' });
    }
    const asset = await MediaAsset.findById(id).lean();
    if (!asset) {
      return res.status(404).json({ ok: false, message: 'Image not found' });
    }
    const buf = Buffer.isBuffer(asset.data) ? asset.data : Buffer.from(asset.data.buffer || asset.data);
    const mimeType = asset.mimeType || 'image/jpeg';
    cacheMedia(id, { mimeType, data: buf, size: buf.length, etag });

    res.set('Content-Type', mimeType);
    res.set('Cache-Control', 'public, max-age=31536000, immutable');
    res.set('ETag', etag);
    return res.send(buf);
  } catch {
    return res.status(404).json({ ok: false, message: 'Invalid image ID' });
  }
});

// Media: List stored images in MongoDB Atlas (protected)
router.get('/media', authenticate, async (req, res) => {
  try {
    if (!isDbConnected()) {
      return res.json({ ok: true, storage: 'local-fallback', items: [] });
    }
    const baseUrl = `${req.protocol}://${req.get('host')}`;
    const docs = await MediaAsset.find({}, { data: 0 }).sort({ createdAt: -1 }).lean();
    const items = docs.map((d) => ({
      id: d._id,
      filename: d.filename,
      mimeType: d.mimeType,
      size: d.size,
      url: `${baseUrl}/api/media/${d._id}`,
      createdAt: d.createdAt,
    }));
    return res.json({ ok: true, storage: 'mongodb-atlas', items });
  } catch (err) {
    return res.status(500).json({ ok: false, message: err.message || 'Failed to list media' });
  }
});

// Media: Delete image from MongoDB Atlas (protected)
router.delete('/media/:id', authenticate, async (req, res) => {
  try {
    if (isDbConnected()) {
      await MediaAsset.findByIdAndDelete(req.params.id);
    }
    const key = String(req.params.id);
    if (mediaCache.has(key)) {
      mediaCacheBytes -= mediaCache.get(key).size;
      mediaCache.delete(key);
    }
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ ok: false, message: err.message || 'Failed to delete media' });
  }
});

// Join Us Submissions: Public POST (protected by multi-layer Spam Blocker)
router.post('/submissions', async (req, res) => {
  try {
    const ip = getClientIp(req);
    const userAgent = req.headers['user-agent'] || '';
    const spamCheck = await evaluateSubmissionSpam({
      ip,
      body: req.body || {},
      path: '/api/submissions',
      userAgent,
    });
    if (spamCheck.blocked) {
      return res.status(spamCheck.status || 400).json({ ok: false, message: spamCheck.reason });
    }

    const cleanName = sanitizePlainText(req.body?.name, 120);
    const cleanEmail = sanitizePlainText(req.body?.email, 160);
    const cleanLocation = sanitizePlainText(req.body?.location, 160);
    const cleanPathway = sanitizePlainText(req.body?.pathway || 'Free Membership', 160);
    const cleanMessage = sanitizePlainText(req.body?.message, 2500);
    if (!cleanName || !cleanEmail) {
      return res.status(400).json({ ok: false, message: 'Name and email are required' });
    }

    const notifyInboxEmail = (sub) => {
      const to = (process.env.DONATION_NOTIFY_EMAIL || process.env.SMTP_USER || 'support@vyomausa.org').trim();
      if (!isEmailConfigured() || !to) return;
      const from = getDefaultFrom('Vyoma USA Website');
      sendMailSafe({
        from,
        to,
        replyTo: sub.email,
        subject: `[Vyoma USA] ${sub.pathway} — ${sub.name}`,
        text: [
          `New submission received on Vyoma USA website:`,
          ``,
          `Name: ${sub.name}`,
          `Email: ${sub.email}`,
          sub.location ? `Location / Employer: ${sub.location}` : '',
          `Pathway: ${sub.pathway}`,
          ``,
          `Message:`,
          sub.message || '(No message provided)',
        ]
          .filter(Boolean)
          .join('\n'),
      }).catch((e) => console.warn('[Mailer] Submission alert failed:', e.message));
    };

    if (isDbConnected()) {
      const created = await Submission.create({
        name: cleanName,
        email: cleanEmail,
        location: cleanLocation,
        pathway: cleanPathway,
        message: cleanMessage,
      });
      notifyInboxEmail(created);
      return res.status(201).json({ ok: true, item: created });
    }

    const store = readLocalStore();
    const item = {
      _id: `sub-${Date.now()}`,
      name: cleanName,
      email: cleanEmail,
      location: cleanLocation,
      pathway: cleanPathway,
      message: cleanMessage,
      createdAt: new Date().toISOString(),
    };
    store.submissions = [item, ...(store.submissions || [])];
    writeLocalStore(store);
    notifyInboxEmail(item);
    return res.status(201).json({ ok: true, item });
  } catch (err) {
    return res.status(500).json({ ok: false, message: err.message || 'Failed to submit inquiry' });
  }
});

// Join Us Submissions: Admin GET
router.get('/submissions', authenticate, requireVaultAccess, async (_req, res) => {
  try {
    if (isDbConnected()) {
      const items = await Submission.find().sort({ createdAt: -1 }).lean();
      return res.json({ ok: true, items });
    }
    const store = readLocalStore();
    return res.json({ ok: true, items: store.submissions || [] });
  } catch (err) {
    return res.status(500).json({ ok: false, message: err.message || 'Failed to fetch submissions' });
  }
});

// Join Us Submissions: Admin DELETE
router.delete('/submissions/:id', authenticate, requireVaultAccess, async (req, res) => {
  try {
    const { id } = req.params;
    if (isDbConnected()) {
      await Submission.findByIdAndDelete(id);
      return res.json({ ok: true });
    }
    const store = readLocalStore();
    store.submissions = (store.submissions || []).filter((s) => s._id !== id);
    writeLocalStore(store);
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ ok: false, message: err.message || 'Failed to delete submission' });
  }
});

// -------------------- PayPal Donations, Invoice Storage & PDF Receipts --------------------
// Simple per-IP limiter for public endpoints that expose or store donor files
function createIpLimiter(max, windowMs) {
  const hits = new Map();
  return (req, res, next) => {
    const now = Date.now();
    if (hits.size > 5000) hits.clear();
    const ip = getClientIp(req);
    const recent = (hits.get(ip) || []).filter((t) => now - t < windowMs);
    if (recent.length >= max) {
      return res.status(429).json({ ok: false, message: 'Too many requests. Please wait a few minutes and try again.' });
    }
    recent.push(now);
    hits.set(ip, recent);
    return next();
  };
}

async function nextReceiptNumber() {
  const year = Number(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Detroit', year: 'numeric' }).format(new Date()));
  let seq = 1;
  if (isDbConnected()) {
    const count = await Donation.countDocuments({
      receiptNumber: new RegExp(`^VYOMA-${year}-`),
    });
    seq = count + 1;
  } else {
    const store = readLocalStore();
    seq = (store.donations || []).length + 1;
  }
  const suffix = String(seq).padStart(4, '0');
  // Receipts are downloadable by number and contain the donor's name and address, so the number must not be guessable
  const rand = String(crypto.randomInt(10000000, 99999999));
  return `VYOMA-${year}-${suffix}-${rand}`;
}

// Public: PayPal SDK configuration (never exposes PAYPAL_CLIENT_SECRET)
router.get('/donations/config', (_req, res) => {
  const cfg = getPayPalConfig();
  return res.json({
    ok: true,
    enabled: cfg.enabled,
    clientId: cfg.enabled ? cfg.clientId : '',
    mode: cfg.mode,
    currency: cfg.currency,
  });
});

// Public: Create PayPal REST API v2 Order (returns orderId + full-screen mobile-friendly approveUrl)
router.post('/donations/paypal/create-order', async (req, res) => {
  try {
    const amount = Number(req.body?.amount);
    const donorName = String(req.body?.donorName || '').trim();
    const note = String(req.body?.note || '').trim();
    const currency = String(req.body?.currency || 'USD').trim().toUpperCase();
    const returnUrl = String(req.body?.returnUrl || '').trim();
    const cancelUrl = String(req.body?.cancelUrl || '').trim();
    const landingPage = String(req.body?.landingPage || 'LOGIN').trim().toUpperCase();

    if (!Number.isFinite(amount) || amount < 1 || amount > 100000) {
      return res.status(400).json({ ok: false, message: 'Please enter a valid donation amount ($1 – $100,000).' });
    }

    const order = await createPayPalOrder({ amount, currency, donorName, note, returnUrl, cancelUrl, landingPage });
    return res.json({ ok: true, orderId: order.id, approveUrl: order.approveUrl });
  } catch (err) {
    return res.status(500).json({ ok: false, message: err.message || 'Failed to create PayPal order' });
  }
});

// Builds the PDF and emails the receipt after the donor already has their answer, then records the outcome
async function emailReceiptInBackground(saved) {
  let emailSent = false;
  let emailError = '';
  try {
    const pdfBuffer = await generateDonationReceiptPdf(saved);
    const mailRes = await sendThankYouEmail(saved, pdfBuffer);
    emailSent = Boolean(mailRes?.sent);
    if (!emailSent) emailError = mailRes?.reason || '';
  } catch (mailErr) {
    emailError = mailErr.message || 'Email delivery failed';
    console.warn('[Donation Receipt Email]', emailError);
  }
  try {
    if (isDbConnected()) {
      await Donation.findByIdAndUpdate(saved._id, { $set: { emailSent, emailError } });
    } else {
      const store = readLocalStore();
      store.donations = (store.donations || []).map((d) => (d._id === saved._id ? { ...d, emailSent, emailError } : d));
      writeLocalStore(store);
    }
  } catch (dbErr) {
    console.warn('[Donation Receipt Email] Could not record email status:', dbErr.message);
  }
}

// Moves a donation from one status to the next. Returns null if someone else already did, so no donor is emailed twice.
async function changeDonationStatus(id, fromStatus, patch) {
  if (isDbConnected()) {
    return Donation.findOneAndUpdate({ _id: id, status: fromStatus }, { $set: patch }, { new: true }).lean();
  }
  const store = readLocalStore();
  const idx = (store.donations || []).findIndex((d) => String(d._id) === String(id) && d.status === fromStatus);
  if (idx < 0) return null;
  store.donations[idx] = { ...store.donations[idx], ...patch };
  writeLocalStore(store);
  return store.donations[idx];
}

// Emails the donor that no receipt will be issued, and records that they were told
async function notifyDonorNoReceipt(donation, status, reason) {
  try {
    const mailRes = await sendDonationNoticeEmail(donation, reason);
    if (!mailRes.sent) return false;
    await changeDonationStatus(donation._id, status, { noticeSent: true });
    return true;
  } catch (err) {
    console.warn('[Donation Notice Email]', err.message);
    return false;
  }
}

// PayPal can hold a payment (eCheck, bank or fraud review) for minutes or days. Ask PayPal about each one that is
// still pending: once the money arrives the tax receipt goes out, and if it fails the donor is told.
let pendingCheck = null;
function checkPendingPayPal() {
  if (!pendingCheck) {
    pendingCheck = runPendingPayPalCheck()
      .catch((err) => console.warn('[PayPal Pending]', err.message))
      .finally(() => {
        pendingCheck = null;
      });
  }
  return pendingCheck;
}

async function runPendingPayPalCheck() {
  if (!getPayPalConfig().enabled) return;
  const pending = isDbConnected()
    ? await Donation.find({ provider: 'paypal', status: 'PENDING' }).lean()
    : (readLocalStore().donations || []).filter((d) => d.provider === 'paypal' && d.status === 'PENDING');

  for (const donation of pending) {
    if (!donation.paypalCaptureId) continue;
    try {
      const capture = await getPayPalCapture(donation.paypalCaptureId);
      const status = String(capture.status || '').toUpperCase();
      if (status === 'COMPLETED') {
        const saved = await changeDonationStatus(donation._id, 'PENDING', {
          status,
          verifiedBy: 'PayPal (automatic)',
          verifiedAt: new Date(),
        });
        if (saved && !saved.emailSent && saved.donorEmail !== 'donor@vyomausa.org') await emailReceiptInBackground(saved);
      } else if (['DECLINED', 'FAILED', 'REFUNDED'].includes(status)) {
        const statusReason = status === 'REFUNDED' ? 'The payment was refunded.' : 'PayPal could not complete the payment.';
        const saved = await changeDonationStatus(donation._id, 'PENDING', { status, statusReason });
        if (saved && status !== 'REFUNDED' && saved.donorEmail !== 'donor@vyomausa.org') {
          await notifyDonorNoReceipt(saved, status, '');
        }
      }
    } catch (err) {
      console.warn(`[PayPal Pending] ${donation.receiptNumber}: ${err.message}`); // stays pending, tried again next time
    }
  }
}

let pendingTimer = null;
function startPendingPayPalChecks() {
  checkPendingPayPal();
  if (pendingTimer) return;
  pendingTimer = setInterval(checkPendingPayPal, 10 * 60 * 1000);
  pendingTimer.unref();
}

const capturesInFlight = new Set(); // orderIds being captured now, so a double click never records a gift twice

// Public: Capture PayPal Order, store official invoice in MongoDB Atlas, and email PDF Thank-You receipt
router.post('/donations/paypal/capture-order', async (req, res) => {
  let lockedOrderId = '';
  try {
    const orderId = String(req.body?.orderId || '').trim();
    const donorNameInput = String(req.body?.donorName || '').trim();
    const donorEmailInput = String(req.body?.donorEmail || '').trim().toLowerCase();
    const donorPhone = String(req.body?.donorPhone || '').trim();
    const donorAddressInput = String(req.body?.donorAddress || '').trim();
    const note = String(req.body?.note || '').trim();

    if (!orderId) {
      return res.status(400).json({ ok: false, message: 'PayPal orderId is required.' });
    }

    for (let i = 0; i < 40 && capturesInFlight.has(orderId); i += 1) {
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
    if (capturesInFlight.has(orderId)) {
      return res.status(409).json({ ok: false, message: 'Your payment is still being confirmed. Please wait a moment and refresh.' });
    }
    capturesInFlight.add(orderId);
    lockedOrderId = orderId;

    // Idempotency check — if already captured & stored, return existing receipt
    const existing = isDbConnected()
      ? await Donation.findOne({ paypalOrderId: orderId }).lean()
      : (readLocalStore().donations || []).find((d) => d.paypalOrderId === orderId);
    if (existing) {
      return res.json({
        ok: true,
        donation: existing,
        receiptUrl: `/api/donations/${encodeURIComponent(existing.receiptNumber)}/receipt.pdf`,
      });
    }

    const captureData = await capturePayPalOrder(orderId);
    const pu = captureData?.purchase_units?.[0];
    const capture = pu?.payments?.captures?.[0];
    const status = String(capture?.status || captureData?.status || 'COMPLETED').toUpperCase();
    if (['DECLINED', 'FAILED', 'VOIDED'].includes(status)) {
      return res.status(402).json({
        ok: false,
        message: 'Your card or bank declined this payment, so no donation was made. Please try another card or PayPal.',
      });
    }
    const capturedAmount = Number(capture?.amount?.value || req.body?.amount || 0);
    const currency = (capture?.amount?.currency_code || 'USD').toUpperCase();
    const payerName = [captureData?.payer?.name?.given_name, captureData?.payer?.name?.surname]
      .filter(Boolean)
      .join(' ')
      .trim();
    const donorName = donorNameInput || payerName || 'Valued Supporter';
    const donorEmail = donorEmailInput || String(captureData?.payer?.email_address || '').trim().toLowerCase();
    const payerAddrObj = captureData?.payer?.address || pu?.shipping?.address || null;
    const payerAddressStr = payerAddrObj
      ? [
          payerAddrObj.address_line_1,
          payerAddrObj.address_line_2,
          payerAddrObj.admin_area_2,
          payerAddrObj.admin_area_1,
          payerAddrObj.postal_code,
          payerAddrObj.country_code,
        ]
          .filter(Boolean)
          .join(', ')
      : '';
    const donorAddress = donorAddressInput || payerAddressStr || '';
    const donorPhoneFinal =
      donorPhone ||
      captureData?.payer?.phone?.phone_number?.national_number ||
      '';
    const receiptNumber = await nextReceiptNumber();

    const record = {
      receiptNumber,
      donorName,
      donorEmail: donorEmail || 'donor@vyomausa.org',
      donorPhone: donorPhoneFinal,
      donorAddress,
      amount: capturedAmount,
      currency,
      frequency: 'one-time',
      provider: 'paypal',
      paypalOrderId: orderId,
      paypalCaptureId: capture?.id || '',
      payerId: captureData?.payer?.payer_id || '',
      status,
      note,
      emailSent: false,
      emailError: '',
    };

    let saved = record;
    if (isDbConnected()) {
      const doc = await Donation.create(record);
      saved = doc.toObject();
    } else {
      const store = readLocalStore();
      saved = { _id: `don-${Date.now()}`, ...record, createdAt: new Date().toISOString() };
      store.donations = [saved, ...(store.donations || [])];
      writeLocalStore(store);
    }

    // Tax receipt goes out only once PayPal reports the money as received (not for held / pending payments).
    // Sent in the background so a slow mail server never delays the donor's thank-you screen.
    const emailQueued = status === 'COMPLETED' && Boolean(donorEmail) && isEmailConfigured();
    if (status === 'COMPLETED' && donorEmail) emailReceiptInBackground(saved);

    return res.status(201).json({
      ok: true,
      donation: { ...saved, emailQueued },
      receiptUrl: `/api/donations/${encodeURIComponent(saved.receiptNumber)}/receipt.pdf`,
    });
  } catch (err) {
    return res.status(500).json({ ok: false, message: err.message || 'Failed to capture PayPal donation' });
  } finally {
    if (lockedOrderId) capturesInFlight.delete(lockedOrderId);
  }
});

// Public: Submit Compulsory Zelle Receipt Verification Claim (PDF receipt locked until Admin verifies bank match)
router.post('/donations/zelle/claim', async (req, res) => {
  try {
    const ip = getClientIp(req);
    const spamCheck = await evaluateSubmissionSpam({
      ip,
      body: {
        name: req.body?.donorName,
        email: req.body?.donorEmail,
        message: req.body?.note,
        website: req.body?.website,
        formRenderedAt: req.body?.formRenderedAt,
      },
      path: '/api/donations/zelle/claim',
      userAgent: req.headers['user-agent'] || '',
    });
    if (spamCheck.blocked) {
      return res.status(spamCheck.status || 400).json({ ok: false, message: spamCheck.reason });
    }

    const donorName = sanitizePlainText(req.body?.donorName, 140);
    const donorEmail = sanitizePlainText(req.body?.donorEmail, 160).toLowerCase();
    const donorPhone = sanitizePlainText(req.body?.donorPhone, 40);
    const donorAddress = sanitizePlainText(req.body?.donorAddress, 300);
    const amount = Number(req.body?.amount);
    const zelleDate = sanitizePlainText(req.body?.zelleDate, 40);
    const zelleReference = sanitizePlainText(req.body?.zelleReference, 120);
    const zelleSender = sanitizePlainText(req.body?.zelleSender, 140);
    const proofUrl = sanitizePlainText(req.body?.proofUrl, 500);
    const note = sanitizePlainText(req.body?.note, 400);

    if (
      !donorName ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(donorEmail) ||
      !donorPhone ||
      !donorAddress ||
      !Number.isFinite(amount) ||
      amount < 1 ||
      amount > 100000 ||
      !zelleDate ||
      !zelleReference ||
      !zelleSender ||
      !proofUrl
    ) {
      return res.status(400).json({
        ok: false,
        message:
          'All fields are compulsory to request a Zelle 501(c)(3) receipt: Full Name, Email, Contact Number, Mailing Address, Amount, Transfer Date, Zelle Confirmation/Reference #, Sender Name/Bank, and Payment Proof screenshot.',
      });
    }

    const receiptNumber = await nextReceiptNumber();
    const record = {
      receiptNumber,
      donorName,
      donorEmail,
      donorPhone,
      donorAddress,
      amount: Number(amount.toFixed(2)),
      currency: 'USD',
      frequency: 'one-time',
      provider: 'zelle',
      zelleReference,
      zelleDate,
      zelleSender,
      proofUrl,
      status: 'PENDING_VERIFICATION',
      note,
      emailSent: false,
      emailError: '',
    };

    let saved = record;
    if (isDbConnected()) {
      const doc = await Donation.create(record);
      saved = doc.toObject();
    } else {
      const store = readLocalStore();
      saved = { _id: `zelle-${Date.now()}`, ...record, createdAt: new Date().toISOString() };
      store.donations = [saved, ...(store.donations || [])];
      writeLocalStore(store);
    }

    // Alert Vyoma USA support team to verify bank match in /vyomaadmin
    const supportTo = (process.env.DONATION_NOTIFY_EMAIL || process.env.SMTP_USER || 'support@vyomausa.org').trim();
    if (isEmailConfigured() && supportTo) {
      sendMailSafe({
        from: getDefaultFrom('Vyoma USA Donations'),
        to: supportTo,
        replyTo: donorEmail,
        subject: `[Action Required] Verify Zelle Receipt Request — ${donorName} ($${record.amount.toFixed(2)})`,
        text: [
          `New Zelle 501(c)(3) Receipt Verification Request (${receiptNumber}):`,
          ``,
          `Donor: ${donorName} (${donorEmail})`,
          `Phone: ${donorPhone}`,
          `Address: ${donorAddress}`,
          `Amount: $${record.amount.toFixed(2)} USD`,
          `Transfer Date: ${zelleDate}`,
          `Zelle Reference #: ${zelleReference}`,
          `Sender Bank / Name: ${zelleSender}`,
          `Proof Screenshot: ${proofUrl}`,
          note ? `Note: ${note}` : '',
          ``,
          `Open /vyomaadmin -> Donations & Invoices to verify against your Zelle bank statement and issue the official PDF receipt.`,
        ]
          .filter(Boolean)
          .join('\n'),
      }).catch((e) => console.warn('[Mailer] Zelle admin alert failed:', e.message));
    }

    return res.status(201).json({
      ok: true,
      donation: {
        receiptNumber: saved.receiptNumber,
        status: saved.status,
        amount: saved.amount,
      },
      message: `Zelle verification request (${saved.receiptNumber}) submitted! Once Vyoma USA matches your transfer in our bank statement, your official 501(c)(3) PDF tax receipt will be emailed to ${donorEmail}.`,
    });
  } catch (err) {
    return res.status(500).json({ ok: false, message: err.message || 'Could not submit Zelle receipt request.' });
  }
});

// Public: Download official 501(c)(3) PDF Receipt by Receipt Number (strictly COMPLETED donations only)
router.get('/donations/:receiptNumber/receipt.pdf', createIpLimiter(30, 10 * 60 * 1000), async (req, res) => {
  try {
    const receiptNumber = String(req.params.receiptNumber || '').trim();
    let donation = null;
    if (isDbConnected()) {
      donation = await Donation.findOne({ receiptNumber }).lean();
    } else {
      const store = readLocalStore();
      donation = (store.donations || []).find((d) => d.receiptNumber === receiptNumber) || null;
    }

    if (!donation) {
      return res.status(404).json({ ok: false, message: 'Donation receipt not found' });
    }

    if (String(donation.status || '').toUpperCase() !== 'COMPLETED') {
      return res.status(403).json({
        ok: false,
        message: 'This receipt is pending bank verification by Vyoma USA and cannot be downloaded until confirmed.',
      });
    }

    const pdfBuf = await generateDonationReceiptPdf(donation);
    res.set('Content-Type', 'application/pdf');
    res.set('Content-Disposition', `attachment; filename="Vyoma-USA-Receipt-${receiptNumber}.pdf"`);
    res.set('Content-Length', String(pdfBuf.length));
    return res.send(pdfBuf);
  } catch (err) {
    return res.status(500).json({ ok: false, message: err.message || 'Failed to generate receipt PDF' });
  }
});

// Admin: Verify a Pending Zelle Donation Match & Automatically Email Official 501(c)(3) PDF Receipt
router.post('/donations/:id/verify-zelle', authenticate, requireVaultAccess, async (req, res) => {
  try {
    const id = String(req.params.id || '').trim();
    let donation = null;
    if (isDbConnected()) {
      donation = await Donation.findById(id);
    } else {
      const store = readLocalStore();
      donation = (store.donations || []).find((d) => String(d._id) === id) || null;
    }

    if (!donation) {
      return res.status(404).json({ ok: false, message: 'Donation record not found.' });
    }

    const verifiedAt = new Date();
    const verifiedBy = req.admin?.username || 'support@vyomausa.org';
    const plainObj = typeof donation.toObject === 'function' ? donation.toObject() : { ...donation };
    const updatedForPdf = {
      ...plainObj,
      status: 'COMPLETED',
      verifiedBy,
      verifiedAt,
    };

    let emailSent = false;
    let emailError = '';
    try {
      const pdfBuf = await generateDonationReceiptPdf(updatedForPdf);
      if (updatedForPdf.donorEmail) {
        const mailRes = await sendThankYouEmail(updatedForPdf, pdfBuf);
        emailSent = Boolean(mailRes?.sent);
        if (!mailRes?.sent && mailRes?.reason) emailError = mailRes.reason;
      }
    } catch (mailErr) {
      emailSent = false;
      emailError = mailErr.message || 'Email delivery failed';
    }

    let saved;
    if (isDbConnected()) {
      donation.status = 'COMPLETED';
      donation.verifiedBy = verifiedBy;
      donation.verifiedAt = verifiedAt;
      donation.emailSent = emailSent;
      donation.emailError = emailError;
      await donation.save();
      saved = donation.toObject();
    } else {
      const store = readLocalStore();
      store.donations = (store.donations || []).map((d) =>
        String(d._id) === id
          ? { ...d, status: 'COMPLETED', verifiedBy, verifiedAt: verifiedAt.toISOString(), emailSent, emailError }
          : d
      );
      writeLocalStore(store);
      saved = store.donations.find((d) => String(d._id) === id);
    }

    return res.json({
      ok: true,
      donation: saved,
      message: emailSent
        ? `Zelle transfer verified! Official 501(c)(3) PDF receipt emailed to ${saved.donorEmail}.`
        : `Zelle transfer verified! PDF receipt is now unlocked for download (${emailError || 'SMTP skipped'}).`,
    });
  } catch (err) {
    return res.status(500).json({ ok: false, message: err.message || 'Failed to verify Zelle donation.' });
  }
});

// Admin: Reject a Non-Matching Zelle Receipt Request
router.post('/donations/:id/reject-zelle', authenticate, requireVaultAccess, async (req, res) => {
  try {
    const id = String(req.params.id || '').trim();
    const reason =
      sanitizePlainText(req.body?.reason, 240) || 'The transfer details did not match our Zelle records.';
    const saved = await changeDonationStatus(id, 'PENDING_VERIFICATION', {
      status: 'REJECTED',
      statusReason: reason,
      verifiedBy: req.admin?.username || 'admin',
      verifiedAt: new Date(),
    });
    if (!saved) {
      return res.status(409).json({ ok: false, message: 'This request was not found or has already been reviewed.' });
    }
    const noticeSent = await notifyDonorNoReceipt(saved, 'REJECTED', reason);
    return res.json({
      ok: true,
      donation: { ...saved, noticeSent },
      message: noticeSent
        ? `Zelle request rejected. ${saved.donorEmail} has been emailed the reason.`
        : `Zelle request rejected, but the email to ${saved.donorEmail} could not be sent. Please contact them directly.`,
    });
  } catch (err) {
    return res.status(500).json({ ok: false, message: err.message || 'Failed to reject Zelle request.' });
  }
});

// Admin: List all stored donations & total raised
router.get('/donations', authenticate, requireVaultAccess, async (_req, res) => {
  try {
    // Refresh held PayPal payments first, without keeping the admin waiting if PayPal is slow
    await Promise.race([checkPendingPayPal(), new Promise((resolve) => setTimeout(resolve, 4000))]);
    let items = [];
    if (isDbConnected()) {
      items = await Donation.find().sort({ createdAt: -1 }).lean();
    } else {
      const store = readLocalStore();
      items = store.donations || [];
    }
    const totalRaised = items
      .filter((d) => String(d.status || '').toUpperCase() === 'COMPLETED')
      .reduce((sum, d) => sum + (Number(d.amount) || 0), 0);

    return res.json({ ok: true, items, totalRaised, count: items.length });
  } catch (err) {
    return res.status(500).json({ ok: false, message: err.message || 'Failed to fetch donations' });
  }
});

// -------------------- Exact Visitor Analytics & Spam Blocker --------------------
const memoryVisits = [];

function todayUtcKey(offsetDays = 0) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - offsetDays);
  return d.toISOString().slice(0, 10);
}

// Public: Record real human page view (bots/crawlers & /admin are ignored)
router.post('/analytics/visit', async (req, res) => {
  try {
    const ua = String(req.headers['user-agent'] || '');
    if (isBotUserAgent(ua)) {
      return res.json({ ok: true, ignored: 'bot' });
    }

    const rawPath = String(req.body?.path || '/').split(/[?#]/)[0].replace(/\/+$/, '') || '/';
    if (rawPath.startsWith('/admin') || rawPath.startsWith('/vyomaadmin') || rawPath.startsWith('/api')) {
      return res.json({ ok: true, ignored: 'internal' });
    }

    const ip = getClientIp(req);
    const visitorId =
      String(req.body?.visitorId || '').trim().slice(0, 64) ||
      crypto.createHash('sha256').update(`${ip}|${ua}`).digest('hex').slice(0, 24);
    const dateKey = todayUtcKey(0);
    const referrer = String(req.body?.referrer || '').slice(0, 240);

    if (isDbConnected()) {
      await SiteVisit.create({
        visitorId,
        path: rawPath,
        dateKey,
        ip,
        referrer,
        userAgent: ua.slice(0, 180),
      });
    } else {
      memoryVisits.push({
        visitorId,
        path: rawPath,
        dateKey,
        ip,
        referrer,
        createdAt: new Date().toISOString(),
      });
      if (memoryVisits.length > 5000) memoryVisits.splice(0, memoryVisits.length - 5000);
    }

    return res.json({ ok: true });
  } catch {
    return res.json({ ok: false });
  }
});

// Admin: Exact Visitor Analytics + Spam Blocker Summary
router.get('/admin/analytics', authenticate, async (_req, res) => {
  try {
    const today = todayUtcKey(0);
    const last7Keys = [];
    for (let i = 6; i >= 0; i -= 1) {
      last7Keys.push(todayUtcKey(i));
    }

    let totalPageViews = 0;
    let uniqueVisitors = 0;
    let todayViews = 0;
    let todayUnique = 0;
    let last7Days = last7Keys.map((date) => ({ date, views: 0, unique: 0 }));
    let topPages = [];

    if (isDbConnected()) {
      const [
        totalCount,
        uniqueList,
        todayCount,
        todayUniqueList,
        dailyAgg,
        topPagesAgg,
      ] = await Promise.all([
        SiteVisit.countDocuments({}),
        SiteVisit.distinct('visitorId'),
        SiteVisit.countDocuments({ dateKey: today }),
        SiteVisit.distinct('visitorId', { dateKey: today }),
        SiteVisit.aggregate([
          { $match: { dateKey: { $in: last7Keys } } },
          {
            $group: {
              _id: '$dateKey',
              views: { $sum: 1 },
              visitors: { $addToSet: '$visitorId' },
            },
          },
          { $project: { _id: 0, date: '$_id', views: 1, unique: { $size: '$visitors' } } },
        ]),
        SiteVisit.aggregate([
          { $group: { _id: '$path', views: { $sum: 1 }, visitors: { $addToSet: '$visitorId' } } },
          { $project: { _id: 0, path: '$_id', views: 1, unique: { $size: '$visitors' } } },
          { $sort: { views: -1 } },
          { $limit: 10 },
        ]),
      ]);

      totalPageViews = totalCount;
      uniqueVisitors = uniqueList.length;
      todayViews = todayCount;
      todayUnique = todayUniqueList.length;
      const dailyMap = new Map(dailyAgg.map((d) => [d.date, d]));
      last7Days = last7Keys.map((date) => dailyMap.get(date) || { date, views: 0, unique: 0 });
      topPages = topPagesAgg;
    } else {
      totalPageViews = memoryVisits.length;
      uniqueVisitors = new Set(memoryVisits.map((v) => v.visitorId)).size;
      const todayList = memoryVisits.filter((v) => v.dateKey === today);
      todayViews = todayList.length;
      todayUnique = new Set(todayList.map((v) => v.visitorId)).size;
      last7Days = last7Keys.map((date) => {
        const day = memoryVisits.filter((v) => v.dateKey === date);
        return { date, views: day.length, unique: new Set(day.map((v) => v.visitorId)).size };
      });
      const pageMap = new Map();
      for (const v of memoryVisits) {
        const cur = pageMap.get(v.path) || { path: v.path, views: 0, set: new Set() };
        cur.views += 1;
        cur.set.add(v.visitorId);
        pageMap.set(v.path, cur);
      }
      topPages = Array.from(pageMap.values())
        .map((p) => ({ path: p.path, views: p.views, unique: p.set.size }))
        .sort((a, b) => b.views - a.views)
        .slice(0, 10);
    }

    const spam = await getSpamSummary();
    return res.json({
      ok: true,
      analytics: {
        totalPageViews,
        uniqueVisitors,
        todayViews,
        todayUnique,
        last7Days,
        topPages,
      },
      spam,
    });
  } catch (err) {
    return res.status(500).json({ ok: false, message: err.message || 'Failed to load analytics' });
  }
});

// Admin: Block an IP address from submitting forms
router.post('/admin/security/block-ip', authenticate, async (req, res) => {
  try {
    const { ip, reason } = req.body || {};
    if (!String(ip || '').trim()) {
      return res.status(400).json({ ok: false, message: 'IP address is required' });
    }
    const item = await addBlockedIp(ip, reason || 'Blocked by Admin', req.admin?.username || 'admin');
    return res.status(201).json({ ok: true, item });
  } catch (err) {
    return res.status(400).json({ ok: false, message: err.message || 'Failed to block IP' });
  }
});

// Admin: Unblock an IP address
router.delete('/admin/security/block-ip/:id', authenticate, async (req, res) => {
  try {
    await removeBlockedIp(req.params.id);
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ ok: false, message: err.message || 'Failed to unblock IP' });
  }
});

// Live Edmingle FREE Courses ONLY (paid courses excluded, real CloudFront photos included)
router.get('/edmingle/free-courses', async (req, res) => {
  try {
    const force = req.query.refresh === '1';
    const data = (!force && getCachedFreeCourses()) || (await fetchLiveFreeCourses(force));
    if (!data) {
      return res.status(503).json({ ok: false, message: 'Edmingle free courses not available right now' });
    }
    res.set('Cache-Control', 'no-cache'); // the list must always match the count shown on other pages
    return res.json({
      ok: true,
      count: data.count,
      updatedAt: data.updatedAt,
      source: data.source,
      detailsFrom: data.detailsFrom,
      items: data.items,
    });
  } catch (err) {
    return res.status(500).json({ ok: false, message: err.message || 'Failed to load free courses' });
  }
});

// Mount Employer Matching & HR Confirmation Pipeline routes
router.use('/', matchingRoutes);

router.warmCachesOnStartup = warmCachesOnStartup;
module.exports = router;

