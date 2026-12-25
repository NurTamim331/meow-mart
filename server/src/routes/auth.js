const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { db } = require('../db');
const { JWT_SECRET } = require('../config');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

function signToken(user) {
  return jwt.sign({ sub: user.id, role: user.role }, JWT_SECRET, { expiresIn: '7d' });
}

function sanitizeUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    phone: user.phone,
    default_shipping_address: user.default_shipping_address,
    created_at: user.created_at,
  };
}

router.post('/register', (req, res) => {
  const name = String(req.body?.name || '').trim();
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const phone = req.body?.phone ? String(req.body.phone).trim() : null;
  const defaultShippingAddress = req.body?.default_shipping_address
    ? String(req.body.default_shipping_address).trim()
    : null;

  if (!name || !email || password.length < 6) {
    return res.status(400).json({ error: 'Name, valid email, and password (min 6 chars) are required' });
  }

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) {
    return res.status(409).json({ error: 'Email is already registered' });
  }

  const passwordHash = bcrypt.hashSync(password, 10);
  const result = db
    .prepare(
      `INSERT INTO users (name, email, password_hash, role, phone, default_shipping_address)
       VALUES (?, ?, ?, 'customer', ?, ?)`,
    )
    .run(name, email, passwordHash, phone, defaultShippingAddress);

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(result.lastInsertRowid);
  return res.status(201).json({
    token: signToken(user),
    user: sanitizeUser(user),
  });
});

router.post('/login', (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');

  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }

  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }

  return res.json({
    token: signToken(user),
    user: sanitizeUser(user),
  });
});

router.get('/me', requireAuth, (req, res) => {
  return res.json({ user: sanitizeUser(req.user) });
});

router.put('/profile', requireAuth, (req, res) => {
  const name = String(req.body?.name ?? req.user.name).trim();
  const phone = req.body?.phone !== undefined ? String(req.body.phone || '').trim() || null : req.user.phone;
  const address =
    req.body?.default_shipping_address !== undefined
      ? String(req.body.default_shipping_address || '').trim() || null
      : req.user.default_shipping_address;

  if (!name) {
    return res.status(400).json({ error: 'Name cannot be empty' });
  }

  db.prepare('UPDATE users SET name = ?, phone = ?, default_shipping_address = ? WHERE id = ?').run(
    name,
    phone,
    address,
    req.user.id,
  );

  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  return res.json({ user: sanitizeUser(updated) });
});

module.exports = router;
