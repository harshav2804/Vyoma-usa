const { isDbConnected } = require('../config/database');
const { BlockedIp, SpamLog } = require('../models/SecurityBlock');

const BOT_UA_REGEX =
  /bot|crawler|spider|slurp|bingpreview|facebookexternalhit|whatsapp|telegrambot|discordbot|curl|wget|python-requests|axios|postman|headless|lighthouse|pagespeed|uptimerobot|pingdom|ahrefs|semrush|mj12bot|dotbot|yandex|baiduspider|duckduckbot|applebot|gptbot|claudebot|perplexitybot/i;

const SPAM_TEXT_REGEX =
  /\b(viagra|cialis|casino|betting|crypto\s*giveaway|buy\s*backlinks|seo\s*package|rank\s*#1\s*on\s*google|porn|xxx|loan\s*approved|forex\s*signals|earn\s*\$?\d{3,}\s*daily|doubleclick|googlesyndication|popunder|adnetwork)\b/i;

const XSS_AND_AD_INJECT_REGEX =
  /(<\s*script|<\s*iframe|<\s*object|<\s*embed|<\s*svg[^>]*on\w+|javascript:|vbscript:|data:text\/html|on(error|load|click|mouseover)\s*=|document\.cookie|window\.location|\beval\s*\()/i;

function sanitizePlainText(val = '', maxLen = 2000) {
  return String(val || '')
    .replace(/<[^>]*>/g, '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLen);
}

// In-memory rate limit & fallback stores
const submitRateMap = new Map(); // ip -> number[] timestamps
const memoryBlockedIps = new Map(); // ip -> { _id, ip, reason, hits, createdAt }
const memorySpamLogs = [];

let cachedBlockedSet = new Set();
let cacheExpiresAt = 0;

function getClientIp(req) {
  const xff = req.headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) {
    return xff.split(',')[0].trim().replace(/^::ffff:/, '');
  }
  const raw = req.ip || req.socket?.remoteAddress || '';
  return String(raw).replace(/^::ffff:/, '').trim() || 'unknown';
}

function isBotUserAgent(ua = '') {
  if (!ua || ua.length < 10) return true;
  return BOT_UA_REGEX.test(ua);
}

function invalidateBlockCache() {
  cacheExpiresAt = 0;
}

async function getBlockedIpSet() {
  const now = Date.now();
  if (now < cacheExpiresAt) return cachedBlockedSet;
  if (isDbConnected()) {
    const docs = await BlockedIp.find({}, 'ip').lean();
    cachedBlockedSet = new Set(docs.map((d) => d.ip));
  } else {
    cachedBlockedSet = new Set(memoryBlockedIps.keys());
  }
  cacheExpiresAt = now + 30 * 1000;
  return cachedBlockedSet;
}

async function isIpBlocked(ip) {
  if (!ip || ip === 'unknown') return false;
  const set = await getBlockedIpSet();
  return set.has(ip);
}

async function recordSpamBlock({ ip, path = '/api/submissions', reason, payloadPreview = '', userAgent = '' }) {
  try {
    if (isDbConnected()) {
      await SpamLog.create({
        ip,
        path,
        reason,
        payloadPreview: String(payloadPreview || '').slice(0, 220),
        userAgent: String(userAgent || '').slice(0, 180),
      });
      await BlockedIp.updateOne({ ip }, { $inc: { hits: 1 } }).catch(() => {});
    } else {
      memorySpamLogs.unshift({
        _id: `spam-${Date.now()}`,
        ip,
        path,
        reason,
        payloadPreview: String(payloadPreview || '').slice(0, 220),
        userAgent: String(userAgent || '').slice(0, 180),
        createdAt: new Date().toISOString(),
      });
      if (memorySpamLogs.length > 100) memorySpamLogs.length = 100;
      const b = memoryBlockedIps.get(ip);
      if (b) b.hits += 1;
    }
  } catch {
    // non-fatal
  }
}

async function evaluateSubmissionSpam({ ip, body = {}, path = '/api/submissions', userAgent = '' }) {
  const preview = `${body.name || ''} <${body.email || ''}> ${String(body.message || '').slice(0, 100)}`.trim();

  // 1. Explicit IP blocklist
  if (await isIpBlocked(ip)) {
    await recordSpamBlock({ ip, path, reason: 'Blocked IP attempted submission', payloadPreview: preview, userAgent });
    return { blocked: true, status: 403, reason: 'Your IP address has been blocked due to spam activity.' };
  }

  // 2. Hidden honeypot field filled by bot
  const hp = String(body.website || body.companyUrl || body.hpField || '').trim();
  if (hp) {
    await recordSpamBlock({ ip, path, reason: 'Honeypot trap triggered (automated bot)', payloadPreview: preview, userAgent });
    return { blocked: true, status: 400, reason: 'Submission rejected by spam protection.' };
  }

  // 3. Super-human instant submission (< 1.5s after form render)
  const renderedAt = Number(body.formRenderedAt || 0);
  // (a negative age only means the visitor's phone clock runs ahead of ours, so never block on it)
  const formAge = Date.now() - renderedAt;
  if (renderedAt > 0 && formAge >= 0 && formAge < 1500) {
    await recordSpamBlock({ ip, path, reason: 'Submitted too fast (< 1.5s bot behavior)', payloadPreview: preview, userAgent });
    return { blocked: true, status: 429, reason: 'Please take a moment before submitting the form.' };
  }

  // 4. Per-IP submission rate limit (max 4 per 15 minutes)
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  const recent = (submitRateMap.get(ip) || []).filter((ts) => now - ts < windowMs);
  if (recent.length >= 4) {
    await recordSpamBlock({ ip, path, reason: 'Rate limit exceeded (>4 submissions in 15 min)', payloadPreview: preview, userAgent });
    return { blocked: true, status: 429, reason: 'Too many submissions from your network. Please try again later.' };
  }
  recent.push(now);
  submitRateMap.set(ip, recent);

  // 5. XSS / Script / Ad-Injection & Spam keyword / URL flood detection
  const combinedText = `${body.name || ''} ${body.email || ''} ${body.location || ''} ${body.pathway || ''} ${body.message || ''}`;
  if (XSS_AND_AD_INJECT_REGEX.test(combinedText)) {
    await recordSpamBlock({ ip, path, reason: 'XSS / script or ad-injection payload blocked', payloadPreview: preview, userAgent });
    return { blocked: true, status: 400, reason: 'Invalid characters or script content rejected by security filter.' };
  }
  const urlMatches = combinedText.match(/https?:\/\/|www\./gi) || [];
  if (urlMatches.length >= 3) {
    await recordSpamBlock({ ip, path, reason: 'Excessive links detected in message', payloadPreview: preview, userAgent });
    return { blocked: true, status: 400, reason: 'Message flagged as spam (too many links).' };
  }
  if (SPAM_TEXT_REGEX.test(combinedText)) {
    await recordSpamBlock({ ip, path, reason: 'Known spam or ad keywords detected', payloadPreview: preview, userAgent });
    return { blocked: true, status: 400, reason: 'Message flagged by spam filter.' };
  }

  return { blocked: false };
}

async function listBlockedIps() {
  if (isDbConnected()) {
    return BlockedIp.find({}).sort({ createdAt: -1 }).lean();
  }
  return Array.from(memoryBlockedIps.values());
}

async function addBlockedIp(ip, reason = 'Blocked by Admin', blockedBy = 'admin') {
  const cleanIp = String(ip || '').trim().replace(/^::ffff:/, '');
  if (!cleanIp) throw new Error('Valid IP address is required');
  invalidateBlockCache();
  if (isDbConnected()) {
    return BlockedIp.findOneAndUpdate(
      { ip: cleanIp },
      { $set: { ip: cleanIp, reason: reason.trim() || 'Blocked by Admin', blockedBy } },
      { upsert: true, new: true }
    ).lean();
  }
  const rec = { _id: `bip-${Date.now()}`, ip: cleanIp, reason: reason.trim() || 'Blocked by Admin', blockedBy, hits: 0, createdAt: new Date().toISOString() };
  memoryBlockedIps.set(cleanIp, rec);
  return rec;
}

async function removeBlockedIp(idOrIp) {
  invalidateBlockCache();
  if (isDbConnected()) {
    await BlockedIp.deleteOne({ $or: [{ _id: idOrIp }, { ip: idOrIp }] }).catch(() => BlockedIp.deleteOne({ ip: idOrIp }));
    return true;
  }
  for (const [k, v] of memoryBlockedIps.entries()) {
    if (k === idOrIp || v._id === idOrIp) memoryBlockedIps.delete(k);
  }
  return true;
}

async function getSpamSummary() {
  if (isDbConnected()) {
    const [blockedSpamCount, recentSpamLogs, blockedIps] = await Promise.all([
      SpamLog.countDocuments({}),
      SpamLog.find({}).sort({ createdAt: -1 }).limit(30).lean(),
      BlockedIp.find({}).sort({ createdAt: -1 }).lean(),
    ]);
    return { blockedSpamCount, recentSpamLogs, blockedIps };
  }
  return {
    blockedSpamCount: memorySpamLogs.length,
    recentSpamLogs: memorySpamLogs.slice(0, 30),
    blockedIps: Array.from(memoryBlockedIps.values()),
  };
}

module.exports = {
  getClientIp,
  isBotUserAgent,
  isIpBlocked,
  sanitizePlainText,
  evaluateSubmissionSpam,
  listBlockedIps,
  addBlockedIp,
  removeBlockedIp,
  getSpamSummary,
};

