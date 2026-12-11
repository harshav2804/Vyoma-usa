const jwt = require('jsonwebtoken');

let currentTokenVersion = 1;

function getJwtSecret() {
  return process.env.JWT_SECRET || 'vyoma-usa-super-secret-jwt-key-change-in-production';
}

function setActiveTokenVersion(v) {
  const num = Number(v);
  if (Number.isFinite(num) && num >= 1) {
    currentTokenVersion = num;
  }
}

function getActiveTokenVersion() {
  return currentTokenVersion;
}

function signAdminToken(username, tokenVersion = currentTokenVersion) {
  return jwt.sign(
    { username, role: 'admin', tv: Number(tokenVersion) || 1 },
    getJwtSecret(),
    { expiresIn: '24h' }
  );
}

function authenticate(req, res, next) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.setHeader('Pragma', 'no-cache');

  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token) {
    return res.status(401).json({ ok: false, message: 'Authentication required' });
  }
  try {
    const decoded = jwt.verify(token, getJwtSecret());
    if (decoded.role !== 'admin') {
      return res.status(403).json({ ok: false, message: 'Admin privileges required' });
    }
    if (decoded.tv && Number(decoded.tv) < currentTokenVersion) {
      return res.status(401).json({ ok: false, message: 'Session revoked after security update. Please sign in again.' });
    }
    req.admin = decoded;
    return next();
  } catch {
    return res.status(401).json({ ok: false, message: 'Invalid or expired session token' });
  }
}

module.exports = { authenticate, signAdminToken, setActiveTokenVersion, getActiveTokenVersion };
