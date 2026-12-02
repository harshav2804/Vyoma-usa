const express = require('express');
const bcrypt = require('bcryptjs');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const zlib = require('zlib');
const { isDbConnected, getLastDbError } = require('../config/database');
const SiteContent = require('../models/SiteContent');
const AdminUser = require('../models/AdminUser');
const Submission = require('../models/Submission');
const MediaAsset = require('../models/MediaAsset');
const { readLocalStore, writeLocalStore } = require('../utils/localStore');
const { authenticate, signAdminToken } = require('../middleware/authenticate');
const {
  applyEdmingleStatsToContent,
  fetchLiveEdmingleStats,
  getCachedEdmingleStats,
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

// Auth: Login (Username + Password — no email required)
router.post('/auth/login', async (req, res) => {
  try {
    const { username = '', password = '' } = req.body || {};
    const admin = await getOrInitAdmin();
    const userMatch = username.trim() === admin.username;
    const passMatch = await bcrypt.compare(password, admin.passwordHash);

    if (!userMatch || !passMatch) {
      return res.status(401).json({ ok: false, message: 'Invalid username or password' });
    }

    const token = signAdminToken(admin.username);
    return res.json({ ok: true, token, username: admin.username });
  } catch (err) {
    return res.status(500).json({ ok: false, message: err.message || 'Login failed' });
  }
});

// Auth: Verify session
router.get('/auth/me', authenticate, (req, res) => {
  res.json({ ok: true, username: req.admin.username });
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

// Join Us Submissions: Public POST
router.post('/submissions', async (req, res) => {
  try {
    const { name = '', email = '', location = '', pathway = 'Free Membership', message = '' } = req.body || {};
    if (!name.trim() || !email.trim()) {
      return res.status(400).json({ ok: false, message: 'Name and email are required' });
    }

    if (isDbConnected()) {
      const created = await Submission.create({
        name: name.trim(),
        email: email.trim(),
        location: location.trim(),
        pathway: pathway.trim(),
        message: message.trim(),
      });
      return res.status(201).json({ ok: true, item: created });
    }

    const store = readLocalStore();
    const item = {
      _id: `sub-${Date.now()}`,
      name: name.trim(),
      email: email.trim(),
      location: location.trim(),
      pathway: pathway.trim(),
      message: message.trim(),
      createdAt: new Date().toISOString(),
    };
    store.submissions = [item, ...(store.submissions || [])];
    writeLocalStore(store);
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

router.warmCachesOnStartup = warmCachesOnStartup;
module.exports = router;

