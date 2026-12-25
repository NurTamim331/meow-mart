const jwt = require('jsonwebtoken');
const { JWT_SECRET } = require('../config');
const { db } = require('../db');

function loadUserFromHeader(req) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  if (!token) return null;

  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const user = db
      .prepare('SELECT id, name, email, role, phone, default_shipping_address, created_at FROM users WHERE id = ?')
      .get(payload.sub);
    return user || null;
  } catch {
    return null;
  }
}

function optionalAuth(req, _res, next) {
  req.user = loadUserFromHeader(req);
  next();
}

function requireAuth(req, res, next) {
  const user = loadUserFromHeader(req);
  if (!user) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  req.user = user;
  return next();
}

function requireAdmin(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required' });
  }
  return next();
}

module.exports = {
  optionalAuth,
  requireAuth,
  requireAdmin,
};
