const path = require('node:path');

const SERVER_ROOT = path.resolve(__dirname, '..');

function resolveDbPath() {
  const configured = process.env.DB_PATH || './data/store.db';
  return path.isAbsolute(configured)
    ? configured
    : path.resolve(SERVER_ROOT, configured);
}

module.exports = {
  PORT: Number(process.env.PORT) || 4000,
  CLIENT_ORIGIN: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  JWT_SECRET: process.env.JWT_SECRET || 'dev-desk-tech-gear-secret-key',
  DB_PATH: resolveDbPath(),
};
