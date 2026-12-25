const crypto = require('node:crypto');
const fs = require('node:fs');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { createRequire } = require('node:module');

const SERVER_ROOT = path.resolve(__dirname, '..', '..');
const SEED_SCRIPT = path.join(SERVER_ROOT, 'src', 'db', 'seed.js');
const SERVER_ENTRY = path.join(SERVER_ROOT, 'src', 'index.js');

const serverRequire = createRequire(path.join(SERVER_ROOT, 'package.json'));
const Database = serverRequire('better-sqlite3');

const TEST_JWT_SECRET = crypto.randomBytes(32).toString('hex');
const TEST_ADMIN_PASSWORD = `Adm-${crypto.randomBytes(12).toString('base64url')}`;
const TEST_CUSTOMER_PASSWORD = `Cus-${crypto.randomBytes(12).toString('base64url')}`;

function createTempDb(prefix = 'meow-mart-test-') {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  const dbPath = path.join(dir, 'test.db');
  return {
    dir,
    dbPath,
    cleanup() {
      fs.rmSync(dir, { recursive: true, force: true });
    },
  };
}

function openDb(dbPath) {
  const db = new Database(dbPath);
  db.pragma('foreign_keys = ON');
  return db;
}

function runSeed({ dbPath, reset = false }) {
  const args = [SEED_SCRIPT];
  if (reset) args.push('--reset');

  const result = spawnSync(process.execPath, args, {
    cwd: SERVER_ROOT,
    env: {
      ...process.env,
      DB_PATH: dbPath,
      JWT_SECRET: TEST_JWT_SECRET,
      SEED_ADMIN_PASSWORD: TEST_ADMIN_PASSWORD,
      SEED_CUSTOMER_PASSWORD: TEST_CUSTOMER_PASSWORD,
    },
    encoding: 'utf8',
    timeout: 20000,
  });

  if (result.error) {
    throw result.error;
  }
  if (result.status !== 0) {
    throw new Error(
      `Seed script failed (exit ${result.status}):\nSTDOUT:\n${result.stdout}\nSTDERR:\n${result.stderr}`,
    );
  }
  return result;
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const address = srv.address();
      const port = address.port;
      srv.close((err) => {
        if (err) reject(err);
        else resolve(port);
      });
    });
  });
}

async function waitForHealth(baseUrl, child, getLogs, timeoutMs = 10000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (child.exitCode !== null) {
      throw new Error(`Test server exited early with code ${child.exitCode}.\n${getLogs()}`);
    }
    try {
      const res = await fetch(`${baseUrl}/api/health`);
      if (res.ok) return;
    } catch {
      // Server not listening yet
    }
    await new Promise((r) => setTimeout(r, 80));
  }
  throw new Error(`Timed out waiting for test server at ${baseUrl}.\n${getLogs()}`);
}

async function startTestServer({ dbPath }) {
  const port = await getFreePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  let stdout = '';
  let stderr = '';

  const child = spawn(process.execPath, [SERVER_ENTRY], {
    cwd: SERVER_ROOT,
    env: {
      ...process.env,
      PORT: String(port),
      DB_PATH: dbPath,
      JWT_SECRET: TEST_JWT_SECRET,
      CLIENT_ORIGIN: 'http://127.0.0.1:5173',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  child.stdout.on('data', (chunk) => {
    stdout += chunk.toString();
  });
  child.stderr.on('data', (chunk) => {
    stderr += chunk.toString();
  });

  const getLogs = () => `STDOUT:\n${stdout}\nSTDERR:\n${stderr}`;

  try {
    await waitForHealth(baseUrl, child, getLogs);
  } catch (err) {
    if (child.exitCode === null) {
      child.kill();
    }
    throw err;
  }

  return {
    baseUrl,
    port,
    async request(urlPath, { method = 'GET', body, token } = {}) {
      const headers = {};
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
      if (body !== undefined) {
        headers['Content-Type'] = 'application/json';
      }
      const res = await fetch(`${baseUrl}${urlPath}`, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
      const text = await res.text();
      let json = null;
      if (text) {
        try {
          json = JSON.parse(text);
        } catch {
          json = null;
        }
      }
      return { status: res.status, ok: res.ok, json, text, headers: res.headers };
    },
    async stop() {
      if (child.exitCode !== null) return;
      await new Promise((resolve) => {
        const timer = setTimeout(() => {
          try {
            child.kill('SIGKILL');
          } catch {
            // ignore
          }
          resolve();
        }, 3000);
        child.once('close', () => {
          clearTimeout(timer);
          resolve();
        });
        child.kill();
      });
    },
  };
}

function futureIso(hoursFromNow = 48) {
  return new Date(Date.now() + hoursFromNow * 60 * 60 * 1000).toISOString();
}

function pastIso(hoursAgo = 48) {
  return new Date(Date.now() - hoursAgo * 60 * 60 * 1000).toISOString();
}

function toSqliteTimestamp(date = new Date()) {
  return date.toISOString().slice(0, 19).replace('T', ' ');
}

module.exports = {
  SERVER_ROOT,
  SEED_SCRIPT,
  TEST_JWT_SECRET,
  TEST_ADMIN_PASSWORD,
  TEST_CUSTOMER_PASSWORD,
  createTempDb,
  openDb,
  runSeed,
  startTestServer,
  futureIso,
  pastIso,
  toSqliteTimestamp,
};
