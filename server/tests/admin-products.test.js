const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const {
  TEST_ADMIN_PASSWORD,
  TEST_CUSTOMER_PASSWORD,
  createTempDb,
  openDb,
  runSeed,
  startTestServer,
  futureIso,
  pastIso,
} = require('./helpers/test-env');

describe('Admin Products & Timed Deals API', () => {
  let tempDb;
  let server;
  let adminToken;
  let customerToken;
  let createdProductId;

  before(async () => {
    tempDb = createTempDb('meow-admin-');
    runSeed({ dbPath: tempDb.dbPath });
    server = await startTestServer({ dbPath: tempDb.dbPath });

    const adminLogin = await server.request('/api/auth/login', {
      method: 'POST',
      body: { email: 'admin@desktech.store', password: TEST_ADMIN_PASSWORD },
    });
    adminToken = adminLogin.json.token;

    const customerLogin = await server.request('/api/auth/login', {
      method: 'POST',
      body: { email: 'alex@example.com', password: TEST_CUSTOMER_PASSWORD },
    });
    customerToken = customerLogin.json.token;
  });

  after(async () => {
    if (server) await server.stop();
    if (tempDb) tempDb.cleanup();
  });

  it('enforces RBAC: 401 unauthenticated and 403 for customer on all /api/admin/products endpoints', async () => {
    const endpoints = [
      { method: 'GET', path: '/api/admin/products' },
      { method: 'POST', path: '/api/admin/products', body: { title: 'X', description: 'Y', category: 'Z', price: 10 } },
      { method: 'PUT', path: '/api/admin/products/1', body: { title: 'X' } },
      { method: 'PATCH', path: '/api/admin/products/1/deal', body: { special_price: 5, special_price_ends_at: futureIso() } },
      { method: 'DELETE', path: '/api/admin/products/1' },
    ];

    for (const ep of endpoints) {
      const unauth = await server.request(ep.path, { method: ep.method, body: ep.body });
      assert.equal(unauth.status, 401, `Expected 401 for unauth ${ep.method} ${ep.path}`);

      const cust = await server.request(ep.path, {
        method: ep.method,
        body: ep.body,
        token: customerToken,
      });
      assert.equal(cust.status, 403, `Expected 403 for customer ${ep.method} ${ep.path}`);
    }
  });

  it('POST /api/admin/products validates input, creates product, and logs initial price_history', async () => {
    const badPrice = await server.request('/api/admin/products', {
      method: 'POST',
      token: adminToken,
      body: { title: 'Bad', description: 'Desc', category: 'Cat', price: -10 },
    });
    assert.equal(badPrice.status, 400);

    const badStock = await server.request('/api/admin/products', {
      method: 'POST',
      token: adminToken,
      body: { title: 'Bad', description: 'Desc', category: 'Cat', price: 10, stock: -1 },
    });
    assert.equal(badStock.status, 400);

    const badRating = await server.request('/api/admin/products', {
      method: 'POST',
      token: adminToken,
      body: { title: 'Bad', description: 'Desc', category: 'Cat', price: 10, rating: 5.5 },
    });
    assert.equal(badRating.status, 400);

    const res = await server.request('/api/admin/products', {
      method: 'POST',
      token: adminToken,
      body: {
        title: 'Admin Created Wrist Rest',
        description: 'Solid walnut ergonomic wrist rest for 75% keyboards.',
        category: 'Accessories',
        price: 49.99,
        stock: 15,
        rating: 4.6,
        image_url: 'https://example.com/wrist-rest.png',
      },
    });

    assert.equal(res.status, 201);
    assert.equal(res.json.product.title, 'Admin Created Wrist Rest');
    assert.equal(res.json.product.price, 49.99);
    assert.equal(res.json.product.effective_price, 49.99);
    assert.equal(res.json.product.deal_active, false);
    assert.equal(res.json.product.is_active, 1);

    createdProductId = res.json.product.id;

    // Verify initial price_history row
    const detail = await server.request(`/api/products/${createdProductId}`);
    assert.equal(detail.status, 200);
    assert.equal(detail.json.price_history.length, 1);
    assert.equal(detail.json.price_history[0].recorded_price, 49.99);
    assert.equal(detail.json.price_history[0].price_type, 'regular');
  });

  it('GET /api/admin/products returns accurate active_alert_count and avg_target_price demand metrics', async () => {
    // Seed deterministic alerts on createdProductId:
    // - alex: active, target 35.00
    // - maya: active, target 45.00
    // - jordan (new user): active, target NULL (counts in active_alert_count, excluded from avg_target_price)
    const reg = await server.request('/api/auth/register', {
      method: 'POST',
      body: { name: 'Alert Watcher', email: 'watcher@example.com', password: 'Password123!' },
    });
    const watcherId = reg.json.user.id;

    const db = openDb(tempDb.dbPath);
    try {
      const alex = db.prepare('SELECT id FROM users WHERE email = ?').get('alex@example.com');
      const maya = db.prepare('SELECT id FROM users WHERE email = ?').get('maya@example.com');
      const insertAlert = db.prepare(`
        INSERT INTO price_alerts (user_id, product_id, target_price, notify_on_30d_low, is_active)
        VALUES (?, ?, ?, ?, ?)
      `);
      insertAlert.run(alex.id, createdProductId, 35.0, 1, 1);
      insertAlert.run(maya.id, createdProductId, 45.0, 0, 1);
      insertAlert.run(watcherId, createdProductId, null, 1, 1);
    } finally {
      db.close();
    }

    const res = await server.request('/api/admin/products', { token: adminToken });
    assert.equal(res.status, 200);
    const target = res.json.products.find((p) => p.id === createdProductId);
    assert.ok(target);
    assert.equal(target.active_alert_count, 3);
    assert.equal(target.avg_target_price, 40);

    // Confirm an inactive alert is excluded from metrics
    const db2 = openDb(tempDb.dbPath);
    try {
      db2
        .prepare('UPDATE price_alerts SET is_active = 0 WHERE product_id = ? AND target_price = 45.0')
        .run(createdProductId);
    } finally {
      db2.close();
    }

    const res2 = await server.request('/api/admin/products', { token: adminToken });
    const target2 = res2.json.products.find((p) => p.id === createdProductId);
    assert.equal(target2.active_alert_count, 2);
    assert.equal(target2.avg_target_price, 35);
  });

  it('PUT /api/admin/products/:id logs price_history only when base price changes', async () => {
    // Update stock only — should NOT add price_history row
    const noPriceChange = await server.request(`/api/admin/products/${createdProductId}`, {
      method: 'PUT',
      token: adminToken,
      body: { stock: 22 },
    });
    assert.equal(noPriceChange.status, 200);
    assert.equal(noPriceChange.json.price_changed, false);
    assert.equal(noPriceChange.json.product.stock, 22);

    let detail = await server.request(`/api/products/${createdProductId}`);
    assert.equal(detail.json.price_history.length, 1);

    // Update base price — SHOULD add price_history row with price_type='regular'
    const priceChange = await server.request(`/api/admin/products/${createdProductId}`, {
      method: 'PUT',
      token: adminToken,
      body: { price: 60.0 },
    });
    assert.equal(priceChange.status, 200);
    assert.equal(priceChange.json.price_changed, true);
    assert.equal(priceChange.json.product.price, 60);

    detail = await server.request(`/api/products/${createdProductId}`);
    assert.equal(detail.json.price_history.length, 2);
    assert.equal(detail.json.price_history[1].recorded_price, 60);
    assert.equal(detail.json.price_history[1].price_type, 'regular');
  });

  it('PATCH /api/admin/products/:id/deal validates special_price & expiry, sets timed deal, and clears it', async () => {
    // Price >= regular price must fail
    const tooHigh = await server.request(`/api/admin/products/${createdProductId}/deal`, {
      method: 'PATCH',
      token: adminToken,
      body: { special_price: 60, special_price_ends_at: futureIso(48) },
    });
    assert.equal(tooHigh.status, 400);

    // Non-positive price must fail
    const zeroPrice = await server.request(`/api/admin/products/${createdProductId}/deal`, {
      method: 'PATCH',
      token: adminToken,
      body: { special_price: 0, special_price_ends_at: futureIso(48) },
    });
    assert.equal(zeroPrice.status, 400);

    // Past expiry must fail
    const pastExpiry = await server.request(`/api/admin/products/${createdProductId}/deal`, {
      method: 'PATCH',
      token: adminToken,
      body: { special_price: 39.99, special_price_ends_at: pastIso(24) },
    });
    assert.equal(pastExpiry.status, 400);

    // Invalid expiry string must fail
    const badDate = await server.request(`/api/admin/products/${createdProductId}/deal`, {
      method: 'PATCH',
      token: adminToken,
      body: { special_price: 39.99, special_price_ends_at: 'not-a-date' },
    });
    assert.equal(badDate.status, 400);

    // Valid deal succeeds and logs 'special' in price_history
    const setDeal = await server.request(`/api/admin/products/${createdProductId}/deal`, {
      method: 'PATCH',
      token: adminToken,
      body: { special_price: 38.5, special_price_ends_at: futureIso(72) },
    });
    assert.equal(setDeal.status, 200);
    assert.equal(setDeal.json.product.deal_active, true);
    assert.equal(setDeal.json.product.special_price, 38.5);
    assert.equal(setDeal.json.product.effective_price, 38.5);
    assert.equal(setDeal.json.product.lowest_price_30d, 38.5);
    assert.equal(setDeal.json.product.is_lowest_30d, true);

    const detailAfterDeal = await server.request(`/api/products/${createdProductId}`);
    assert.equal(detailAfterDeal.json.price_history.length, 3);
    assert.equal(detailAfterDeal.json.price_history[2].recorded_price, 38.5);
    assert.equal(detailAfterDeal.json.price_history[2].price_type, 'special');

    // Clear deal restores regular price
    const clearDeal = await server.request(`/api/admin/products/${createdProductId}/deal`, {
      method: 'PATCH',
      token: adminToken,
      body: { special_price: null },
    });
    assert.equal(clearDeal.status, 200);
    assert.equal(clearDeal.json.product.deal_active, false);
    assert.equal(clearDeal.json.product.special_price, null);
    assert.equal(clearDeal.json.product.special_price_ends_at, null);
    assert.equal(clearDeal.json.product.effective_price, 60);
  });

  it('DELETE /api/admin/products/:id hard-deletes unreferenced item and soft-deactivates ordered item', async () => {
    // 1. Create and hard-delete an unreferenced product
    const unrefCreate = await server.request('/api/admin/products', {
      method: 'POST',
      token: adminToken,
      body: {
        title: 'Disposable Test Cable',
        description: 'Unreferenced product for hard delete check.',
        category: 'Accessories',
        price: 12.0,
        stock: 3,
      },
    });
    const unrefId = unrefCreate.json.product.id;

    const hardDel = await server.request(`/api/admin/products/${unrefId}`, {
      method: 'DELETE',
      token: adminToken,
    });
    assert.equal(hardDel.status, 200);
    assert.equal(hardDel.json.deleted, true);
    assert.equal(hardDel.json.soft_deactivated, false);

    const afterHardDel = await server.request(`/api/products/${unrefId}`, { token: adminToken });
    assert.equal(afterHardDel.status, 404);

    // 2. Reference createdProductId in an order_item and verify soft-deactivation
    const db = openDb(tempDb.dbPath);
    try {
      const alex = db.prepare('SELECT id FROM users WHERE email = ?').get('alex@example.com');
      const orderId = Number(
        db
          .prepare(
            `INSERT INTO orders (user_id, total_amount, status, shipping_name, shipping_address, shipping_phone, payment_ref, payment_card_last4)
             VALUES (?, 60.0, 'Pending', 'Alex Rivera', '742 Evergreen', '+1-555-0142', 'PAY-TEST-99', '4242')`,
          )
          .run(alex.id).lastInsertRowid,
      );
      db.prepare(
        `INSERT INTO order_items (order_id, product_id, product_title_snapshot, unit_price_at_purchase, quantity)
         VALUES (?, ?, 'Admin Created Wrist Rest', 60.0, 1)`,
      ).run(orderId, createdProductId);
    } finally {
      db.close();
    }

    const softDel = await server.request(`/api/admin/products/${createdProductId}`, {
      method: 'DELETE',
      token: adminToken,
    });
    assert.equal(softDel.status, 200);
    assert.equal(softDel.json.deleted, false);
    assert.equal(softDel.json.soft_deactivated, true);

    // Public view returns 404, admin view sees is_active = 0
    const publicView = await server.request(`/api/products/${createdProductId}`);
    assert.equal(publicView.status, 404);

    const adminView = await server.request(`/api/products/${createdProductId}`, { token: adminToken });
    assert.equal(adminView.status, 200);
    assert.equal(adminView.json.product.is_active, 0);
  });
});
