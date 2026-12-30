const express = require('express');
const compression = require('compression');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const apiRoutes = require('./routes/api');
const { getPublicStats } = require('./services/edmingleStats');

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

// Gzip compression for HTML, JS, CSS, JSON, SVG, and fonts (~75% smaller payloads)
app.use(compression({ threshold: 512, level: 6 }));

// Enterprise Security Headers — blocks XSS, clickjacking, MIME sniffing, & third-party ad/script injection
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), interest-cohort=()');
  res.setHeader(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' https://www.paypal.com https://*.paypal.com",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' data: https://fonts.gstatic.com",
      "img-src 'self' data: blob: https:",
      "connect-src 'self' https://vyoma-usa.onrender.com https://new.vyomausa.org https://vyomausa.org https://www.vyomausa.org https://www.paypal.com https://www.sandbox.paypal.com https://*.paypal.com https://api-m.paypal.com https://api-m.sandbox.paypal.com",
      "frame-src 'self' https://www.youtube.com https://www.youtube-nocookie.com https://www.paypal.com https://www.sandbox.paypal.com https://*.paypal.com",
      "object-src 'none'",
      "base-uri 'self'",
      "frame-ancestors 'none'",
    ].join('; ')
  );
  next();
});

const allowedOrigins = (process.env.CLIENT_ORIGIN || 'http://localhost:3000')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, cb) => {
      if (!origin || allowedOrigins.includes(origin) || origin.startsWith('http://localhost:') || origin.startsWith('http://192.168.')) {
        return cb(null, true);
      }
      return cb(null, true);
    },
    credentials: true,
  })
);

app.use(express.json({ limit: '15mb' }));
app.use(express.urlencoded({ extended: true, limit: '15mb' }));

// Anti-Hacking Shield: Recursively strip MongoDB operators ($...) & prototype pollution keys
function sanitizeNoSqlInput(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) {
    for (let i = 0; i < obj.length; i += 1) {
      sanitizeNoSqlInput(obj[i]);
    }
    return obj;
  }
  for (const key of Object.keys(obj)) {
    if (
      key.startsWith('$') ||
      key.includes('.') && key.startsWith('$') ||
      key === '__proto__' ||
      key === 'constructor' ||
      key === 'prototype'
    ) {
      delete obj[key];
    } else if (typeof obj[key] === 'object' && obj[key] !== null) {
      sanitizeNoSqlInput(obj[key]);
    }
  }
  return obj;
}

app.use((req, res, next) => {
  if (req.body) sanitizeNoSqlInput(req.body);
  if (req.query) sanitizeNoSqlInput(req.query);
  if (req.params) sanitizeNoSqlInput(req.params);
  if (req.path.startsWith('/api/')) {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
  }
  next();
});

// Serve uploaded images statically with long-term browser caching
app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads'), { maxAge: '30d' }));

// API Routes
app.use('/api', apiRoutes);

// Optional single-server hosting: serve built React frontend if present
const FRONTEND_BUILD = path.join(__dirname, '..', '..', 'frontend', 'build');
if (fs.existsSync(FRONTEND_BUILD)) {
  // Every page is sent with the current Edmingle numbers inside it, so the right count shows from the first moment
  const indexHtml = fs.readFileSync(path.join(FRONTEND_BUILD, 'index.html'), 'utf8');
  const renderIndex = () => {
    const stats = getPublicStats();
    if (!stats) return indexHtml;
    const json = JSON.stringify(stats).replace(/</g, '\\u003c');
    return indexHtml.replace('</head>', () => `<script>window.__VYOMA_LIVE_STATS__=${json}</script></head>`);
  };

  // llms.txt (read by AI search engines) gets the live counts too
  app.get('/llms.txt', (_req, res, next) => {
    fs.readFile(path.join(FRONTEND_BUILD, 'llms.txt'), 'utf8', (err, text) => {
      if (err) return next();
      const stats = getPublicStats();
      const body = stats
        ? text
            .replace(/[\d,]+\+(?= unique Sanskrit courses)/g, `${stats.courses}+`)
            .replace(/[\d,]+\+(?= free online Sanskrit courses)/g, `${stats.freeCourses || stats.courses}+`)
            .replace(/[\d,]+\+(?= committed learners)/g, `${stats.users.toLocaleString('en-US')}+`)
            .replace(/[\d,]+\+(?= inspirational teachers)/g, `${stats.teachers}+`)
        : text;
      res.set('Cache-Control', 'no-cache');
      return res.type('text/plain; charset=utf-8').send(body);
    });
  });

  // Hashed webpack JS/CSS chunks: cache for 1 year (immutable)
  app.use(
    '/static',
    express.static(path.join(FRONTEND_BUILD, 'static'), { maxAge: '1y', immutable: true })
  );
  // Versioned fonts & optimized WebP images: cache for 1 year
  app.use(
    '/assets',
    express.static(path.join(FRONTEND_BUILD, 'assets'), { maxAge: '1y', immutable: true })
  );
  // Other public files (robots.txt, sitemap.xml, llms.txt, manifest.json, favicons)
  app.use(
    express.static(FRONTEND_BUILD, {
      index: false,
      maxAge: '7d',
    })
  );
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/') || req.path.startsWith('/uploads/')) return next();
    res.setHeader('Cache-Control', 'no-cache, must-revalidate');
    return res.type('html').send(renderIndex());
  });
}

// Error handler
app.use((err, _req, res, _next) => {
  console.error('[API Error]', err.message);
  res.status(400).json({ ok: false, message: err.message || 'Server error' });
});

module.exports = app;

