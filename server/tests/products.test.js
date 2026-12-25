const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const {
  TEST_ADMIN_PASSWORD,
  TEST_CUSTOMER_PASSWORD,
  createTempDb,
  openDb,
  runSeed,
  startTestServer,
  toSqliteTimestamp,
} = require('./helpers/test-env');

describe('Public Products API', () => {
  let tempDb;
  let server;
  let customerToken;
  let adminToken;
  let fixtureIds = {};

  before(async () => {
    tempDb = createTempDb('meow-products-');
    runSeed({ dbPath: tempDb.dbPath });

    // Insert deterministic fixture products directly into the temp DB so tests
    // stay independent of any future catalog seed data changes.
    const db = openDb(tempDb.dbPath);
    try {
      const insertProduct = db.prepare(`
        INSERT INTO products (title, description, category, price, special_price, special_price_ends_at, stock, rating, image_url, is_active)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      const insertHistory = db.prepare(`
        INSERT INTO price_history (product_id, recorded_price, price_type, recorded_at)
        VALUES (?, ?, ?, ?)
      `);

      const daysFromNow = (d) => toSqliteTimestamp(new Date(Date.now() + d * 86400000));

      // Active product with an active timed deal that IS the 30-day low
      fixtureIds.activeDeal = Number(
        insertProduct.run(
          'Test Fixture Active Deal Board',
          'UniqueSearchTokenAlpha gasket keyboard',
          'FixtureBoards',
          200,
          120,
          daysFromNow(3),
          10,
          4.9,
          'https://example.com/active-deal.png',
          1,
        ).lastInsertRowid,
      );
      insertHistory.run(fixtureIds.activeDeal, 200, 'regular', daysFromNow(-20));
      insertHistory.run(fixtureIds.activeDeal, 150, 'special', daysFromNow(-10));
      insertHistory.run(fixtureIds.activeDeal, 120, 'special', daysFromNow(-1));
      // Older than 30 days — must NOT affect lowest_price_30d or price_history
      insertHistory.run(fixtureIds.activeDeal, 50, 'special', daysFromNow(-45));

      // Active product with an EXPIRED deal (effective_price must fall back to regular price)
      fixtureIds.expiredDeal = Number(
        insertProduct.run(
          'Test Fixture Expired Deal Mouse',
          'UniqueSearchTokenBeta wireless sensor',
          'FixtureMice',
          180,
          90,
          daysFromNow(-2),
          5,
          4.2,
          'https://example.com/expired-deal.png',
          1,
        ).lastInsertRowid,
      );
      insertHistory.run(fixtureIds.expiredDeal, 180, 'regular', daysFromNow(-25));
      insertHistory.run(fixtureIds.expiredDeal, 90, 'special', daysFromNow(-5));

      // Active mid-priced fixture product (not at 30-day low)
      fixtureIds.midPrice = Number(
        insertProduct.run(
          'Test Fixture Mid Lamp',
          'Balanced desk lighting UniqueSearchTokenAlpha',
          'FixtureBoards',
          150,
          null,
          null,
          0,
          3.8,
          'https://example.com/mid.png',
          1,
        ).lastInsertRowid,
      );
      insertHistory.run(fixtureIds.midPrice, 150, 'regular', daysFromNow(-22));
      insertHistory.run(fixtureIds.midPrice, 110, 'special', daysFromNow(-12));

      // Inactive product (must NOT appear in public catalog, 404 for public detail)
      fixtureIds.inactive = Number(
        insertProduct.run(
          'Test Fixture Hidden Product',
          'UniqueSearchTokenAlpha hidden item',
          'FixtureBoards',
          50,
          null,
          null,
          5,
          5.0,
          'https://example.com/hidden.png',
          0,
        ).lastInsertRowid,
      );

      // Attach an active alert for alex@example.com on activeDeal, and an inactive one on midPrice
      const alex = db.prepare('SELECT id FROM users WHERE email = ?').get('alex@example.com');
      db.prepare(`
        INSERT INTO price_alerts (user_id, product_id, target_price, notify_on_30d_low, is_active)
        VALUES (?, ?, ?, ?, 1)
      `).run(alex.id, fixtureIds.activeDeal, 115, 1);
      db.prepare(`
        INSERT INTO price_alerts (user_id, product_id, target_price, notify_on_30d_low, is_active)
        VALUES (?, ?, ?, ?, 0)
      `).run(alex.id, fixtureIds.midPrice, 100, 1);
    } finally {
      db.close();
    }

    server = await startTestServer({ dbPath: tempDb.dbPath });

    const customerLogin = await server.request('/api/auth/login', {
      method: 'POST',
      body: { email: 'alex@example.com', password: TEST_CUSTOMER_PASSWORD },
    });
    customerToken = customerLogin.json.token;

    const adminLogin = await server.request('/api/auth/login', {
      method: 'POST',
      body: { email: 'admin@desktech.store', password: TEST_ADMIN_PASSWORD },
    });
    adminToken = adminLogin.json.token;
  });

  after(async () => {
    if (server) await server.stop();
    if (tempDb) tempDb.cleanup();
  });

  it('GET /api/products returns only active products and distinct active categories', async () => {
    const res = await server.request('/api/products');
    assert.equal(res.status, 200);
    assert.ok(Array.isArray(res.json.products));
    assert.ok(Array.isArray(res.json.categories));
    assert.ok(res.json.products.every((p) => p.is_active === 1));
    assert.equal(
      res.json.products.some((p) => p.id === fixtureIds.inactive),
      false,
    );
    assert.ok(res.json.categories.includes('FixtureBoards'));
    assert.ok(res.json.categories.includes('FixtureMice'));
  });

  it('GET /api/products supports search q across title and description (case-insensitive)', async () => {
    const byDesc = await server.request('/api/products?q=uniquesearchtokenalpha');
    assert.equal(byDesc.status, 200);
    const ids = byDesc.json.products.map((p) => p.id);
    assert.ok(ids.includes(fixtureIds.activeDeal));
    assert.ok(ids.includes(fixtureIds.midPrice));
    assert.equal(ids.includes(fixtureIds.inactive), false);
    assert.equal(ids.includes(fixtureIds.expiredDeal), false);

    const byTitle = await server.request('/api/products?q=Expired+Deal+Mouse');
    assert.equal(byTitle.status, 200);
    assert.deepEqual(
      byTitle.json.products.map((p) => p.id),
      [fixtureIds.expiredDeal],
    );
  });

  it('GET /api/products filters by category, effective minPrice/maxPrice, and minRating', async () => {
    const byCat = await server.request('/api/products?category=FixtureBoards');
    assert.equal(byCat.status, 200);
    assert.deepEqual(
      byCat.json.products.map((p) => p.id).sort((a, b) => a - b),
      [fixtureIds.activeDeal, fixtureIds.midPrice].sort((a, b) => a - b),
    );

    // effective_price of activeDeal is 120 (deal active), midPrice is 150, expiredDeal is 180 (deal expired)
    const priceWindow = await server.request(
      '/api/products?q=Test+Fixture&minPrice=115&maxPrice=140',
    );
    assert.equal(priceWindow.status, 200);
    assert.deepEqual(
      priceWindow.json.products.map((p) => p.id),
      [fixtureIds.activeDeal],
    );

    // Expired deal should NOT match maxPrice=100 even though special_price=90
    const expiredExcluded = await server.request(
      '/api/products?category=FixtureMice&maxPrice=100',
    );
    assert.equal(expiredExcluded.status, 200);
    assert.equal(expiredExcluded.json.products.length, 0);

    // Expired deal SHOULD match minPrice=170 (regular price 180)
    const expiredIncluded = await server.request(
      '/api/products?category=FixtureMice&minPrice=170',
    );
    assert.equal(expiredIncluded.status, 200);
    assert.deepEqual(
      expiredIncluded.json.products.map((p) => p.id),
      [fixtureIds.expiredDeal],
    );

    const byRating = await server.request('/api/products?q=Test+Fixture&minRating=4.5');
    assert.equal(byRating.status, 200);
    assert.deepEqual(
      byRating.json.products.map((p) => p.id),
      [fixtureIds.activeDeal],
    );
  });

  it('GET /api/products sorts by price_asc, price_desc, and rating_desc using effective_price', async () => {
    const asc = await server.request('/api/products?q=Test+Fixture&sort=price_asc');
    assert.equal(asc.status, 200);
    assert.deepEqual(
      asc.json.products.map((p) => p.effective_price),
      [120, 150, 180],
    );

    const desc = await server.request('/api/products?q=Test+Fixture&sort=price_desc');
    assert.equal(desc.status, 200);
    assert.deepEqual(
      desc.json.products.map((p) => p.effective_price),
      [180, 150, 120],
    );

    const ratingDesc = await server.request('/api/products?q=Test+Fixture&sort=rating_desc');
    assert.equal(ratingDesc.status, 200);
    assert.deepEqual(
      ratingDesc.json.products.map((p) => p.rating),
      [4.9, 4.2, 3.8],
    );
  });

  it('GET /api/products/:id returns computed deal fields, 30d history, and excludes entries older than 30 days', async () => {
    const res = await server.request(`/api/products/${fixtureIds.activeDeal}`);
    assert.equal(res.status, 200);
    assert.equal(res.json.product.deal_active, true);
    assert.equal(res.json.product.price, 200);
    assert.equal(res.json.product.special_price, 120);
    assert.equal(res.json.product.effective_price, 120);
    assert.equal(res.json.product.lowest_price_30d, 120);
    assert.equal(res.json.product.is_lowest_30d, true);
    assert.equal(res.json.my_alert, null);

    // 45-day-old $50 row must be excluded
    assert.equal(res.json.price_history.length, 3);
    assert.deepEqual(
      res.json.price_history.map((h) => h.recorded_price),
      [200, 150, 120],
    );

    // Expired deal should compute deal_active=false and effective_price=price
    const expiredRes = await server.request(`/api/products/${fixtureIds.expiredDeal}`);
    assert.equal(expiredRes.status, 200);
    assert.equal(expiredRes.json.product.deal_active, false);
    assert.equal(expiredRes.json.product.effective_price, 180);
    assert.equal(expiredRes.json.product.lowest_price_30d, 90);
    assert.equal(expiredRes.json.product.is_lowest_30d, false);

    // Mid-priced product has effective_price=150 > lowest_price_30d=110
    const midRes = await server.request(`/api/products/${fixtureIds.midPrice}`);
    assert.equal(midRes.status, 200);
    assert.equal(midRes.json.product.is_lowest_30d, false);
    assert.equal(midRes.json.product.lowest_price_30d, 110);
  });

  it('GET /api/products/:id includes my_alert only for authenticated owner with an active alert', async () => {
    const withAlert = await server.request(`/api/products/${fixtureIds.activeDeal}`, {
      token: customerToken,
    });
    assert.equal(withAlert.status, 200);
    assert.ok(withAlert.json.my_alert);
    assert.equal(withAlert.json.my_alert.target_price, 115);
    assert.equal(withAlert.json.my_alert.notify_on_30d_low, 1);

    // Inactive alert must not be returned
    const withInactiveAlert = await server.request(`/api/products/${fixtureIds.midPrice}`, {
      token: customerToken,
    });
    assert.equal(withInactiveAlert.status, 200);
    assert.equal(withInactiveAlert.json.my_alert, null);

    // Admin has no alert on activeDeal
    const adminView = await server.request(`/api/products/${fixtureIds.activeDeal}`, {
      token: adminToken,
    });
    assert.equal(adminView.status, 200);
    assert.equal(adminView.json.my_alert, null);
  });

  it('GET /api/products/:id returns 400 for invalid IDs and 404 for missing or inactive products', async () => {
    for (const badId of ['abc', '0', '-5', '1.5']) {
      const res = await server.request(`/api/products/${badId}`);
      assert.equal(res.status, 400, `Expected 400 for id=${badId}`);
    }

    const notFound = await server.request('/api/products/999999');
    assert.equal(notFound.status, 404);

    // Inactive product hidden from guest and customer, visible to admin
    const guestInactive = await server.request(`/api/products/${fixtureIds.inactive}`);
    assert.equal(guestInactive.status, 404);

    const customerInactive = await server.request(`/api/products/${fixtureIds.inactive}`, {
      token: customerToken,
    });
    assert.equal(customerInactive.status, 404);

    const adminInactive = await server.request(`/api/products/${fixtureIds.inactive}`, {
      token: adminToken,
    });
    assert.equal(adminInactive.status, 200);
    assert.equal(adminInactive.json.product.is_active, 0);
  });
});
