const crypto = require('node:crypto');
const path = require('node:path');

const SERVER_ROOT = path.resolve(__dirname, '..');

function resolveDbPath() {
  const configured = process.env.DB_PATH || './data/store.db';
  return path.isAbsolute(configured)
    ? configured
    : path.resolve(SERVER_ROOT, configured);
}

function resolveJwtSecret() {
  if (process.env.JWT_SECRET) {
    return process.env.JWT_SECRET;
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET environment variable must be set in production.');
  }
  console.warn('[config] JWT_SECRET is not set; using an ephemeral random secret for this session.');
  return crypto.randomBytes(32).toString('hex');
}

module.exports = {
  PORT: Number(process.env.PORT) || 4000,
  CLIENT_ORIGIN: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  JWT_SECRET: resolveJwtSecret(),
  DB_PATH: resolveDbPath(),
};
