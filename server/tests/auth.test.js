const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { TEST_CUSTOMER_PASSWORD, createTempDb, openDb, runSeed, startTestServer } = require('./helpers/test-env');

describe('Auth & Health API', () => {
  let tempDb;
  let server;

  before(async () => {
    tempDb = createTempDb('meow-auth-');
    runSeed({ dbPath: tempDb.dbPath });
    server = await startTestServer({ dbPath: tempDb.dbPath });
  });

  after(async () => {
    if (server) await server.stop();
    if (tempDb) tempDb.cleanup();
  });

  it('GET /api/health returns ok status, db ok, and active product count', async () => {
    const res = await server.request('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.json.status, 'ok');
    assert.equal(res.json.db, 'ok');
    assert.equal(typeof res.json.activeProducts, 'number');
    assert.ok(res.json.activeProducts > 0);
    assert.ok(res.json.timestamp);

    const db = openDb(tempDb.dbPath);
    try {
      const count = db.prepare('SELECT COUNT(*) AS c FROM products WHERE is_active = 1').get().c;
      assert.equal(res.json.activeProducts, count);
    } finally {
      db.close();
    }
  });

  it('POST /api/auth/register creates a customer account without leaking password_hash', async () => {
    const res = await server.request('/api/auth/register', {
      method: 'POST',
      body: {
        name: 'Jordan Lee',
        email: '  Jordan.Lee@Example.com  ',
        password: 'StrongPassword123!',
        phone: '+1-555-0177',
        default_shipping_address: '101 Tech Blvd, Austin, TX',
      },
    });

    assert.equal(res.status, 201);
    assert.equal(typeof res.json.token, 'string');
    assert.ok(res.json.token.length > 20);
    assert.equal(res.json.user.name, 'Jordan Lee');
    assert.equal(res.json.user.email, 'jordan.lee@example.com');
    assert.equal(res.json.user.role, 'customer');
    assert.equal(res.json.user.phone, '+1-555-0177');
    assert.equal(res.json.user.default_shipping_address, '101 Tech Blvd, Austin, TX');
    assert.equal('password_hash' in res.json.user, false);
    assert.equal('password' in res.json.user, false);

    // Verify password is stored hashed in SQLite
    const db = openDb(tempDb.dbPath);
    try {
      const row = db.prepare('SELECT password_hash FROM users WHERE email = ?').get('jordan.lee@example.com');
      assert.ok(row);
      assert.notEqual(row.password_hash, 'StrongPassword123!');
      assert.match(row.password_hash, /^\$2[aby]\$/);
    } finally {
      db.close();
    }
  });

  it('POST /api/auth/register rejects duplicate email (case-insensitive) with 409', async () => {
    const res = await server.request('/api/auth/register', {
      method: 'POST',
      body: {
        name: 'Duplicate User',
        email: 'JORDAN.LEE@EXAMPLE.COM',
        password: 'AnotherPassword123!',
      },
    });

    assert.equal(res.status, 409);
    assert.match(res.json.error, /already registered/i);
  });

  it('POST /api/auth/register prevents role escalation when role:"admin" is sent', async () => {
    const res = await server.request('/api/auth/register', {
      method: 'POST',
      body: {
        name: 'Sneaky Escalator',
        email: 'sneaky@example.com',
        password: 'Password123!',
        role: 'admin',
      },
    });

    assert.equal(res.status, 201);
    assert.equal(res.json.user.role, 'customer');

    // Confirm token cannot access admin endpoints
    const adminRes = await server.request('/api/admin/products', {
      token: res.json.token,
    });
    assert.equal(adminRes.status, 403);
  });

  it('POST /api/auth/register validates required fields and password length', async () => {
    const missing = await server.request('/api/auth/register', {
      method: 'POST',
      body: { email: 'short@example.com', password: 'password123' },
    });
    assert.equal(missing.status, 400);

    const shortPw = await server.request('/api/auth/register', {
      method: 'POST',
      body: { name: 'Short Pw', email: 'shortpw@example.com', password: '123' },
    });
    assert.equal(shortPw.status, 400);
  });

  it('POST /api/auth/login returns 401 for invalid credentials and 400 for missing fields', async () => {
    const missing = await server.request('/api/auth/login', {
      method: 'POST',
      body: { email: 'alex@example.com' },
    });
    assert.equal(missing.status, 400);

    const wrongPw = await server.request('/api/auth/login', {
      method: 'POST',
      body: { email: 'alex@example.com', password: 'WrongPassword!' },
    });
    assert.equal(wrongPw.status, 401);

    const unknownUser = await server.request('/api/auth/login', {
      method: 'POST',
      body: { email: 'nobody@example.com', password: TEST_CUSTOMER_PASSWORD },
    });
    assert.equal(unknownUser.status, 401);
  });

  it('POST /api/auth/login succeeds for valid user and GET /api/auth/me enforces JWT auth', async () => {
    const loginRes = await server.request('/api/auth/login', {
      method: 'POST',
      body: { email: 'ALEX@example.com', password: TEST_CUSTOMER_PASSWORD },
    });

    assert.equal(loginRes.status, 200);
    assert.equal(typeof loginRes.json.token, 'string');
    assert.equal(loginRes.json.user.email, 'alex@example.com');
    assert.equal(loginRes.json.user.role, 'customer');
    assert.equal('password_hash' in loginRes.json.user, false);

    const meRes = await server.request('/api/auth/me', {
      token: loginRes.json.token,
    });
    assert.equal(meRes.status, 200);
    assert.equal(meRes.json.user.id, loginRes.json.user.id);
    assert.equal(meRes.json.user.email, 'alex@example.com');
    assert.equal('password_hash' in meRes.json.user, false);

    const noToken = await server.request('/api/auth/me');
    assert.equal(noToken.status, 401);

    const badToken = await server.request('/api/auth/me', {
      token: 'not.a.valid.jwt',
    });
    assert.equal(badToken.status, 401);
  });

  it('PUT /api/auth/profile updates and persists name, phone, and default_shipping_address', async () => {
    const loginRes = await server.request('/api/auth/login', {
      method: 'POST',
      body: { email: 'jordan.lee@example.com', password: 'StrongPassword123!' },
    });
    const token = loginRes.json.token;

    const unauth = await server.request('/api/auth/profile', {
      method: 'PUT',
      body: { name: 'Nope' },
    });
    assert.equal(unauth.status, 401);

    const emptyName = await server.request('/api/auth/profile', {
      method: 'PUT',
      token,
      body: { name: '   ' },
    });
    assert.equal(emptyName.status, 400);

    const updateRes = await server.request('/api/auth/profile', {
      method: 'PUT',
      token,
      body: {
        name: 'Jordan Q. Lee',
        phone: '+1-555-9999',
        default_shipping_address: '888 Congress Ave, Suite 500, Austin, TX',
        role: 'admin',
      },
    });

    assert.equal(updateRes.status, 200);
    assert.equal(updateRes.json.user.name, 'Jordan Q. Lee');
    assert.equal(updateRes.json.user.phone, '+1-555-9999');
    assert.equal(updateRes.json.user.default_shipping_address, '888 Congress Ave, Suite 500, Austin, TX');
    assert.equal(updateRes.json.user.role, 'customer');

    // Confirm persistence via /api/auth/me
    const meRes = await server.request('/api/auth/me', { token });
    assert.equal(meRes.status, 200);
    assert.equal(meRes.json.user.name, 'Jordan Q. Lee');
    assert.equal(meRes.json.user.phone, '+1-555-9999');
    assert.equal(meRes.json.user.default_shipping_address, '888 Congress Ave, Suite 500, Austin, TX');

    // Confirm clearing optional fields with empty strings persists as null
    const clearRes = await server.request('/api/auth/profile', {
      method: 'PUT',
      token,
      body: { phone: '', default_shipping_address: '' },
    });
    assert.equal(clearRes.status, 200);
    assert.equal(clearRes.json.user.name, 'Jordan Q. Lee');
    assert.equal(clearRes.json.user.phone, null);
    assert.equal(clearRes.json.user.default_shipping_address, null);
  });
});
