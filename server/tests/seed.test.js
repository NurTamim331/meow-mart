const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { createTempDb, openDb, runSeed } = require('./helpers/test-env');

const EXPECTED_TABLES = [
  'users',
  'products',
  'price_history',
  'price_alerts',
  'notifications',
  'cart_items',
  'orders',
  'order_items',
  'messages',
];

function getTableCounts(db) {
  const counts = {};
  for (const table of EXPECTED_TABLES) {
    counts[table] = db.prepare(`SELECT COUNT(*) AS c FROM ${table}`).get().c;
  }
  return counts;
}

describe('Database Seed Script', () => {
  it('creates all 9 tables, satisfies core invariants, is idempotent, and supports --reset', () => {
    const tempDb = createTempDb('meow-seed-');
    try {
      // First seed run
      runSeed({ dbPath: tempDb.dbPath });

      let db = openDb(tempDb.dbPath);
      let firstCounts;
      try {
        const tables = db
          .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")
          .all()
          .map((r) => r.name);

        for (const expected of EXPECTED_TABLES) {
          assert.ok(tables.includes(expected), `Missing expected table: ${expected}`);
        }
        assert.equal(tables.length, EXPECTED_TABLES.length);

        firstCounts = getTableCounts(db);

        // Foreign key integrity check
        assert.deepEqual(db.pragma('foreign_key_check'), []);

        // Core user invariants
        const admin = db.prepare('SELECT email, role, password_hash FROM users WHERE email = ?').get('admin@desktech.store');
        assert.ok(admin);
        assert.equal(admin.role, 'admin');
        assert.match(admin.password_hash, /^\$2[aby]\$/);

        const customers = db.prepare("SELECT email, password_hash FROM users WHERE role = 'customer'").all();
        assert.ok(customers.length >= 2);
        for (const c of customers) {
          assert.match(c.password_hash, /^\$2[aby]\$/);
        }

        // Core product & price_history invariants
        assert.ok(firstCounts.products >= 10, `Expected >= 10 seeded products, got ${firstCounts.products}`);
        const badProducts = db
          .prepare(
            `SELECT id FROM products
             WHERE price <= 0 OR stock < 0 OR rating < 0 OR rating > 5
                OR TRIM(title) = '' OR TRIM(description) = '' OR TRIM(category) = '' OR TRIM(image_url) = ''`,
          )
          .all();
        assert.equal(badProducts.length, 0);

        const productsWithoutHistory = db
          .prepare(
            `SELECT p.id FROM products p
             LEFT JOIN price_history ph ON ph.product_id = p.id
             GROUP BY p.id
             HAVING COUNT(ph.id) = 0`,
          )
          .all();
        assert.equal(productsWithoutHistory.length, 0);

        // Core relational invariants on alerts/notifications/orders/messages
        assert.ok(firstCounts.price_alerts > 0);
        assert.ok(firstCounts.notifications > 0);
        assert.ok(firstCounts.orders > 0);
        assert.ok(firstCounts.order_items > 0);
        assert.ok(firstCounts.messages > 0);

        const orderCheck = db
          .prepare(
            `SELECT o.id, o.total_amount, SUM(oi.unit_price_at_purchase * oi.quantity) AS items_sum
             FROM orders o
             JOIN order_items oi ON oi.order_id = o.id
             GROUP BY o.id`,
          )
          .all();
        for (const row of orderCheck) {
          assert.equal(Math.round(row.total_amount * 100), Math.round(row.items_sum * 100));
        }
      } finally {
        db.close();
      }

      // Second seed run (idempotency check)
      runSeed({ dbPath: tempDb.dbPath });

      db = openDb(tempDb.dbPath);
      try {
        const secondCounts = getTableCounts(db);
        assert.deepEqual(secondCounts, firstCounts, 'Running seed twice must produce identical row counts');
      } finally {
        db.close();
      }

      // Mutate DB with extra rows, then run with --reset
      db = openDb(tempDb.dbPath);
      try {
        db.prepare(
          `INSERT INTO users (name, email, password_hash, role) VALUES ('Extra', 'extra@example.com', '$2a$10$hash', 'customer')`,
        ).run();
        db.prepare(
          `INSERT INTO products (title, description, category, price, stock, rating, image_url)
           VALUES ('Extra Product', 'Should be wiped by reset', 'Misc', 25, 1, 4.0, 'https://example.com/x.png')`,
        ).run();
        const mutatedCounts = getTableCounts(db);
        assert.equal(mutatedCounts.users, firstCounts.users + 1);
        assert.equal(mutatedCounts.products, firstCounts.products + 1);
      } finally {
        db.close();
      }

      runSeed({ dbPath: tempDb.dbPath, reset: true });

      db = openDb(tempDb.dbPath);
      try {
        const resetCounts = getTableCounts(db);
        assert.deepEqual(resetCounts, firstCounts, 'Seed --reset must restore exact baseline row counts');
        assert.equal(
          db.prepare('SELECT id FROM users WHERE email = ?').get('extra@example.com'),
          undefined,
        );
        assert.deepEqual(db.pragma('foreign_key_check'), []);
      } finally {
        db.close();
      }
    } finally {
      tempDb.cleanup();
    }
  });
});
