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
const { authenticate, signAdminToken } = require('../middleware/authenticate');
const {
  getPayPalConfig,
  createPayPalOrder,
  capturePayPalOrder,
} = require('../services/paypalService');
const {
  generateDonationReceiptPdf,
  sendThankYouEmail,
} = require('../services/receiptService');
const nodemailer = require('nodemailer');
const {
  applyEdmingleStatsToContent,
  fetchLiveEdmingleStats,
  getCachedEdmingleStats,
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

  if (!isDbConnected()) return;
  try {
    const t0 = Date.now();
    const doc = await SiteContent.findOne({ key: 'main' }).lean();
    setContentCache('mongodb-atlas', doc ? doc.data : null);

    const assets = await MediaAsset.find({}).lean();
    let warmed = 0;
    for (const asset of assets) {
      if (!asset.data) continue;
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
    return AdminUser.findOneAndUpdate({ key: 'primary-admin' }, patch, { upsert: true, new: true });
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

// Auth: Login (Username + Password + Optional Google Authenticator 6-Digit OTP)
router.post('/auth/login', async (req, res) => {
  try {
    const ip = getClientIp(req);
    const lockMsg = checkLoginLockout(ip);
    if (lockMsg) {
      return res.status(429).json({ ok: false, message: lockMsg });
    }

    const { username = '', password = '', otp = '' } = req.body || {};
    const admin = await getOrInitAdmin();
    const userMatch = username.trim() === admin.username;
    const passMatch = await bcrypt.compare(password, admin.passwordHash);

    if (!userMatch || !passMatch) {
      const remaining = recordFailedLogin(ip);
      const hint = remaining > 0 ? ` (${remaining} attempt${remaining === 1 ? '' : 's'} left)` : ' Account temporarily locked for 15 minutes.';
      return res.status(401).json({ ok: false, message: `Invalid username or password.${hint}` });
    }

    // If Google Authenticator 2FA is enabled, require valid 6-digit TOTP or recovery backup code
    if (admin.totpEnabled && admin.totpSecret) {
      const cleanOtp = String(otp || '').replace(/\s+/g, '').trim();
      if (!cleanOtp) {
        return res.json({ ok: true, requiresOtp: true, username: admin.username });
      }

      let verified = speakeasy.totp.verify({
        secret: admin.totpSecret,
        encoding: 'base32',
        token: cleanOtp.replace(/[^0-9]/g, ''),
        window: 1,
      });

      // Allow one-time backup recovery code (format XXXX-XXXX)
      if (!verified && Array.isArray(admin.backupCodes) && admin.backupCodes.length > 0) {
        const normalizedBackup = cleanOtp.toUpperCase();
        for (let i = 0; i < admin.backupCodes.length; i += 1) {
          const ok = await bcrypt.compare(normalizedBackup, admin.backupCodes[i]);
          if (ok) {
            verified = true;
            const remainingCodes = admin.backupCodes.filter((_, idx) => idx !== i);
            await saveAdminFields({ backupCodes: remainingCodes });
            break;
          }
        }
      }

      if (!verified) {
        const remaining = recordFailedLogin(ip);
        const hint = remaining > 0 ? ` (${remaining} attempt${remaining === 1 ? '' : 's'} left)` : ' Locked for 15 minutes.';
        return res.status(401).json({
          ok: false,
          requiresOtp: true,
          message: `Invalid 6-digit Authenticator code.${hint}`,
        });
      }
    }

    clearLoginAttempts(ip);
    const token = signAdminToken(admin.username);
    return res.json({
      ok: true,
      token,
      username: admin.username,
      totpEnabled: Boolean(admin.totpEnabled),
    });
  } catch (err) {
    return res.status(500).json({ ok: false, message: err.message || 'Login failed' });
  }
});

// -------------------- Gmail / Email 6-Digit OTP Admin Login (100% Free Forever) --------------------
const emailOtpStore = new Map(); // email -> { hash, expiresAt, attempts }
const EMAIL_OTP_TTL_MS = 5 * 60 * 1000; // 5 minutes

function getEnvAllowedAdminEmails() {
  const raw = (process.env.ADMIN_ALLOWED_EMAILS || process.env.SMTP_USER || 'support@vyomausa.org').trim();
  return raw
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

async function getAllowedAdminEmails() {
  try {
    if (isDbConnected()) {
      const admin = await AdminUser.findOne({ key: 'primary-admin' }, 'allowedEmails').lean();
      if (Array.isArray(admin?.allowedEmails) && admin.allowedEmails.length > 0) {
        return admin.allowedEmails.map((e) => String(e).trim().toLowerCase()).filter(Boolean);
      }
    } else {
      const store = readLocalStore();
      if (Array.isArray(store.admin?.allowedEmails) && store.admin.allowedEmails.length > 0) {
        return store.admin.allowedEmails.map((e) => String(e).trim().toLowerCase()).filter(Boolean);
      }
    }
  } catch {
    // fallback to env
  }
  return getEnvAllowedAdminEmails();
}

async function sendAdminOtpEmail(requestedEmail, code) {
  const host = (process.env.SMTP_HOST || '').trim();
  const port = Number(process.env.SMTP_PORT || 587);
  const user = (process.env.SMTP_USER || '').trim();
  const pass = (process.env.SMTP_PASS || '').trim();
  // Security policy: ALL Admin OTPs are routed exclusively to the central support Gmail inbox
  const supportInbox = (process.env.DONATION_NOTIFY_EMAIL || user || 'support@vyomausa.org').trim().toLowerCase();

  if (!host || !user || !pass) {
    console.log(`[Admin Email OTP] SMTP not configured yet. Test OTP for ${requestedEmail} (to ${supportInbox}): ${code} (expires in 5 min)`);
    return { sent: false, devMode: true, deliveredTo: supportInbox };
  }

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });

  const from = (process.env.SMTP_FROM || `"Vyoma USA Admin" <${user}>`).trim();
  await transporter.sendMail({
    from,
    to: supportInbox,
    subject: `${code} is your Vyoma USA Admin Login OTP`,
    html: `
      <div style="font-family: Georgia, serif; max-width: 520px; margin: 0 auto; border: 1px solid #d7e7f7; border-radius: 14px; overflow: hidden;">
        <div style="background: #0756A6; color: #FFFFFF; padding: 22px 24px;">
          <p style="margin: 0 0 4px; font-size: 11px; letter-spacing: 0.12em; text-transform: uppercase; color: #87BDE9;">Vyoma USA · Admin Studio Security</p>
          <h2 style="margin: 0; font-size: 20px;">Your 6-Digit Login OTP</h2>
        </div>
        <div style="padding: 24px; background: #FFFFFF; color: #16324f; line-height: 1.6;">
          <p style="margin-top: 0;">Admin Studio login requested by <strong>${requestedEmail}</strong>. Use this one-time verification code to sign in:</p>
          <div style="margin: 18px 0; padding: 16px; border-radius: 12px; background: #E8F3FC; border: 1px dashed #2389D1; text-align: center;">
            <span style="font-size: 32px; font-weight: 700; letter-spacing: 0.28em; color: #0756A6;">${code}</span>
          </div>
          <p style="font-size: 13px; color: #547290; margin-bottom: 0;">All Admin OTP codes are routed exclusively to <strong>${supportInbox}</strong>. This code expires in <strong>5 minutes</strong>.</p>
        </div>
      </div>
    `,
  });

  return { sent: true, devMode: false, deliveredTo: supportInbox };
}

// Public: Check allowed admin email config (never exposes secrets)
router.get('/auth/email-otp/status', async (_req, res) => {
  const smtpReady = Boolean((process.env.SMTP_HOST || '').trim() && (process.env.SMTP_USER || '').trim() && (process.env.SMTP_PASS || '').trim());
  const allowed = await getAllowedAdminEmails();
  return res.json({
    ok: true,
    smtpReady,
    allowedCount: allowed.length,
  });
});

// Protected: Get Authorized Admin OTP Emails
router.get('/auth/allowed-emails', authenticate, async (_req, res) => {
  try {
    const emails = await getAllowedAdminEmails();
    const smtpReady = Boolean((process.env.SMTP_HOST || '').trim() && (process.env.SMTP_USER || '').trim() && (process.env.SMTP_PASS || '').trim());
    return res.json({
      ok: true,
      emails,
      smtpReady,
      smtpUser: (process.env.SMTP_USER || '').trim(),
    });
  } catch (err) {
    return res.status(500).json({ ok: false, message: err.message || 'Failed to load authorized emails' });
  }
});

// Protected: Update Authorized Admin OTP Emails (Add, Change, or Remove directly from /vyomaadmin)
router.put('/auth/allowed-emails', authenticate, async (req, res) => {
  try {
    const rawList = Array.isArray(req.body?.emails) ? req.body.emails : [];
    const cleaned = Array.from(
      new Set(
        rawList
          .map((e) => String(e || '').trim().toLowerCase())
          .filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e))
      )
    );
    if (cleaned.length === 0) {
      return res.status(400).json({
        ok: false,
        message: 'At least one valid authorized admin email must remain so you are not locked out.',
      });
    }

    if (isDbConnected()) {
      await getOrInitAdmin();
      await AdminUser.findOneAndUpdate(
        { key: 'primary-admin' },
        { $set: { allowedEmails: cleaned } },
        { upsert: true, new: true }
      );
    } else {
      const store = readLocalStore();
      store.admin = { ...(store.admin || {}), allowedEmails: cleaned };
      writeLocalStore(store);
    }

    return res.json({ ok: true, emails: cleaned });
  } catch (err) {
    return res.status(500).json({ ok: false, message: err.message || 'Failed to update authorized emails' });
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

// Step 1: Request 6-digit OTP sent to whitelisted Admin Gmail
router.post('/auth/email-otp/request', async (req, res) => {
  try {
    const ip = getClientIp(req);
    const lockMsg = checkLoginLockout(ip);
    if (lockMsg) return res.status(429).json({ ok: false, message: lockMsg });

    const email = String(req.body?.email || '').trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ ok: false, message: 'Please enter a valid Gmail / email address.' });
    }

    const allowed = await getAllowedAdminEmails();
    if (!allowed.includes(email)) {
      recordFailedLogin(ip);
      return res.status(403).json({
        ok: false,
        message: 'This email is not authorized for Vyoma USA Admin access.',
      });
    }

    const code = String(crypto.randomInt(100000, 999999));
    const hash = await bcrypt.hash(code, 10);
    emailOtpStore.set(email, {
      hash,
      expiresAt: Date.now() + EMAIL_OTP_TTL_MS,
      attempts: 0,
    });

    const delivery = await sendAdminOtpEmail(email, code);
    const maskedInbox = maskSupportEmail(delivery.deliveredTo);
    return res.json({
      ok: true,
      email,
      sent: delivery.sent,
      devMode: delivery.devMode,
      maskedInbox,
      // Only show test OTP if SMTP is not configured yet (so local testing works immediately)
      ...(delivery.devMode ? { testOtp: code } : {}),
      message: delivery.sent
        ? `6-digit OTP sent! Check the main support inbox (${maskedInbox}) to complete sign-in.`
        : `SMTP email not configured yet — use test OTP ${code} (add Gmail App Password in backend/.env to receive real emails).`,
    });
  } catch (err) {
    return res.status(500).json({ ok: false, message: err.message || 'Failed to send OTP email.' });
  }
});

// Step 2: Verify 6-digit Email OTP and issue Admin JWT
router.post('/auth/email-otp/verify', async (req, res) => {
  try {
    const ip = getClientIp(req);
    const lockMsg = checkLoginLockout(ip);
    if (lockMsg) return res.status(429).json({ ok: false, message: lockMsg });

    const email = String(req.body?.email || '').trim().toLowerCase();
    const code = String(req.body?.otp || '').replace(/[^0-9]/g, '');

    if (!email || code.length !== 6) {
      return res.status(400).json({ ok: false, message: 'Enter the 6-digit OTP sent to your email.' });
    }

    const entry = emailOtpStore.get(email);
    if (!entry) {
      return res.status(401).json({ ok: false, message: 'No active OTP found. Please request a new code.' });
    }

    if (entry.expiresAt < Date.now()) {
      emailOtpStore.delete(email);
      return res.status(401).json({ ok: false, message: 'OTP expired (5 minutes). Please request a new code.' });
    }

    const match = await bcrypt.compare(code, entry.hash);
    if (!match) {
      entry.attempts += 1;
      const remaining = recordFailedLogin(ip);
      if (entry.attempts >= 5) emailOtpStore.delete(email);
      return res.status(401).json({
        ok: false,
        message: `Incorrect 6-digit OTP.${remaining > 0 ? ` (${remaining} attempt${remaining === 1 ? '' : 's'} left)` : ' Locked for 15 minutes.'}`,
      });
    }

    emailOtpStore.delete(email);
    clearLoginAttempts(ip);
    const token = signAdminToken(email);
    return res.json({
      ok: true,
      token,
      username: email,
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
    let stats = getCachedEdmingleStats();
    if (!stats || req.query.refresh === '1') {
      stats = await fetchLiveEdmingleStats();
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
      const host = (process.env.SMTP_HOST || '').trim();
      const port = Number(process.env.SMTP_PORT || 587);
      const user = (process.env.SMTP_USER || '').trim();
      const pass = (process.env.SMTP_PASS || '').trim();
      const to = (process.env.DONATION_NOTIFY_EMAIL || user || 'support@vyomausa.org').trim();
      if (!host || !user || !pass || !to) return;
      const from = (process.env.SMTP_FROM || `"Vyoma USA Website" <${user}>`).trim();
      const transporter = nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        auth: { user, pass },
      });
      transporter
        .sendMail({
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
        })
        .catch((e) => console.warn('[SMTP] Submission alert failed:', e.message));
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
router.get('/submissions', authenticate, async (_req, res) => {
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
router.delete('/submissions/:id', authenticate, async (req, res) => {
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
async function nextReceiptNumber() {
  const year = new Date().getFullYear();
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
  const rand = String(Math.floor(10 + Math.random() * 89));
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

// Public: Capture PayPal Order, store official invoice in MongoDB Atlas, and email PDF Thank-You receipt
router.post('/donations/paypal/capture-order', async (req, res) => {
  try {
    const orderId = String(req.body?.orderId || '').trim();
    const donorNameInput = String(req.body?.donorName || '').trim();
    const donorEmailInput = String(req.body?.donorEmail || '').trim().toLowerCase();
    const donorPhone = String(req.body?.donorPhone || '').trim();
    const note = String(req.body?.note || '').trim();

    if (!orderId) {
      return res.status(400).json({ ok: false, message: 'PayPal orderId is required.' });
    }

    // Idempotency check — if already captured & stored, return existing receipt
    if (isDbConnected()) {
      const existing = await Donation.findOne({ paypalOrderId: orderId }).lean();
      if (existing) {
        return res.json({
          ok: true,
          donation: existing,
          receiptUrl: `/api/donations/${encodeURIComponent(existing.receiptNumber)}/receipt.pdf`,
        });
      }
    }

    const captureData = await capturePayPalOrder(orderId);
    const pu = captureData?.purchase_units?.[0];
    const capture = pu?.payments?.captures?.[0];
    const status = capture?.status || captureData?.status || 'COMPLETED';
    const capturedAmount = Number(capture?.amount?.value || req.body?.amount || 0);
    const currency = (capture?.amount?.currency_code || 'USD').toUpperCase();
    const payerName = [captureData?.payer?.name?.given_name, captureData?.payer?.name?.surname]
      .filter(Boolean)
      .join(' ')
      .trim();
    const donorName = donorNameInput || payerName || 'Valued Supporter';
    const donorEmail = donorEmailInput || String(captureData?.payer?.email_address || '').trim().toLowerCase();
    const receiptNumber = await nextReceiptNumber();

    const record = {
      receiptNumber,
      donorName,
      donorEmail: donorEmail || 'donor@vyomausa.org',
      donorPhone,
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

    // Generate official 501(c)(3) PDF receipt & attempt Thank-You email
    let pdfBuffer = null;
    try {
      pdfBuffer = await generateDonationReceiptPdf({ ...record, createdAt: new Date() });
      if (donorEmail) {
        const mailRes = await sendThankYouEmail({ ...record, createdAt: new Date() }, pdfBuffer);
        record.emailSent = Boolean(mailRes?.sent);
        if (!mailRes?.sent && mailRes?.reason) record.emailError = mailRes.reason;
      }
    } catch (mailErr) {
      record.emailSent = false;
      record.emailError = mailErr.message || 'Email delivery failed';
      console.warn('[Donation Receipt Email]', record.emailError);
    }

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

    return res.status(201).json({
      ok: true,
      donation: saved,
      receiptUrl: `/api/donations/${encodeURIComponent(saved.receiptNumber)}/receipt.pdf`,
    });
  } catch (err) {
    return res.status(500).json({ ok: false, message: err.message || 'Failed to capture PayPal donation' });
  }
});

// Public: Download official 501(c)(3) PDF Receipt by Receipt Number
router.get('/donations/:receiptNumber/receipt.pdf', async (req, res) => {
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

    const pdfBuf = await generateDonationReceiptPdf(donation);
    res.set('Content-Type', 'application/pdf');
    res.set('Content-Disposition', `attachment; filename="Vyoma-USA-Receipt-${receiptNumber}.pdf"`);
    res.set('Content-Length', String(pdfBuf.length));
    return res.send(pdfBuf);
  } catch (err) {
    return res.status(500).json({ ok: false, message: err.message || 'Failed to generate receipt PDF' });
  }
});

// Admin: List all stored donations & total raised
router.get('/donations', authenticate, async (_req, res) => {
  try {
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
    res.set('Cache-Control', 'public, max-age=300');
    return res.json({
      ok: true,
      count: data.count,
      updatedAt: data.updatedAt,
      source: data.source,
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

