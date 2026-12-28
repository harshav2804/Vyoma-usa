const jwt = require('jsonwebtoken');

// Full Production Security Active (Secondary Red Alert Vault OTP enforced on Inbox & Donations)
const TEMP_TESTING_ADMIN_MODE = false;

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
    { expiresIn: '1h' }
  );
}

function signVaultToken(username, tokenVersion = currentTokenVersion) {
  return jwt.sign(
    { username, role: 'admin', scope: 'sensitive-vault', tv: Number(tokenVersion) || 1 },
    getJwtSecret(),
    { expiresIn: '30m' }
  );
}

function requireVaultAccess(req, res, next) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  if (TEMP_TESTING_ADMIN_MODE && req.admin && req.admin.role === 'admin') {
    req.vault = req.admin;
    return next();
  }
  const vaultToken = String(req.headers['x-vault-token'] || '').trim();
  if (!vaultToken) {
    return res.status(403).json({
      ok: false,
      vaultRequired: true,
      message: 'Secondary 6-digit OTP verification is required to access Inbox & Receipts or Donations & Invoices.',
    });
  }
  try {
    const decoded = jwt.verify(vaultToken, getJwtSecret());
    if (decoded.role !== 'admin' || decoded.scope !== 'sensitive-vault') {
      return res.status(403).json({ ok: false, vaultRequired: true, message: 'Invalid vault verification token.' });
    }
    if (decoded.tv && Number(decoded.tv) < currentTokenVersion) {
      return res.status(403).json({ ok: false, vaultRequired: true, message: 'Vault session expired. Verify OTP again.' });
    }
    req.vault = decoded;
    return next();
  } catch {
    return res.status(403).json({
      ok: false,
      vaultRequired: true,
      message: 'Vault OTP session expired (30 min). Please request a fresh 6-digit OTP.',
    });
  }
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

module.exports = {
  TEMP_TESTING_ADMIN_MODE,
  authenticate,
  signAdminToken,
  signVaultToken,
  requireVaultAccess,
  setActiveTokenVersion,
  getActiveTokenVersion,
};
