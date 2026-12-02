const jwt = require('jsonwebtoken');

function getJwtSecret() {
  return process.env.JWT_SECRET || 'vyoma-usa-super-secret-jwt-key-change-in-production';
}

function signAdminToken(username) {
  return jwt.sign({ username, role: 'admin' }, getJwtSecret(), { expiresIn: '7d' });
}

function authenticate(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token) {
    return res.status(401).json({ ok: false, message: 'Authentication required' });
  }
  try {
    const decoded = jwt.verify(token, getJwtSecret());
    req.admin = decoded;
    return next();
  } catch {
    return res.status(401).json({ ok: false, message: 'Invalid or expired session token' });
  }
}

module.exports = { authenticate, signAdminToken };

