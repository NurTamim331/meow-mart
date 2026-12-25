const express = require('express');
const { db, toSqliteTimestamp } = require('../db');
const { optionalAuth, requireAuth, requireAdmin } = require('../middleware/auth');

const publicRouter = express.Router();
const adminRouter = express.Router();

function roundPrice(value) {
  return Math.round(Number(value) * 100) / 100;
}

function getLowest30d(productId, effectivePrice) {
  const row = db
    .prepare(
      `SELECT MIN(recorded_price) AS min_price
       FROM price_history
       WHERE product_id = ?
         AND recorded_at >= datetime('now', '-30 days')`,
    )
    .get(productId);
  if (row?.min_price === null || row?.min_price === undefined) {
    return effectivePrice;
  }
  return roundPrice(Math.min(row.min_price, effectivePrice));
}

function enrichProduct(row) {
  const now = toSqliteTimestamp();
  const dealActive =
    row.special_price !== null &&
    row.special_price !== undefined &&
    row.special_price_ends_at !== null &&
    row.special_price_ends_at > now;

  const effectivePrice = roundPrice(dealActive ? row.special_price : row.price);
  const lowestPrice30d = getLowest30d(row.id, effectivePrice);

  return {
    ...row,
    price: roundPrice(row.price),
    special_price: row.special_price === null ? null : roundPrice(row.special_price),
    rating: Number(row.rating),
    deal_active: dealActive,
    effective_price: effectivePrice,
    lowest_price_30d: lowestPrice30d,
    is_lowest_30d: effectivePrice <= lowestPrice30d,
  };
}

// ---------- Public Read Endpoints ----------

publicRouter.get('/', (req, res) => {
  const q = String(req.query.q || '').trim().toLowerCase();
  const category = String(req.query.category || '').trim();
  const minPrice = req.query.minPrice !== undefined && req.query.minPrice !== '' ? Number(req.query.minPrice) : null;
  const maxPrice = req.query.maxPrice !== undefined && req.query.maxPrice !== '' ? Number(req.query.maxPrice) : null;
  const minRating = req.query.minRating !== undefined && req.query.minRating !== '' ? Number(req.query.minRating) : null;
  const sort = String(req.query.sort || 'newest');

  const conditions = ['is_active = 1'];
  const params = [];

  if (q) {
    conditions.push('(LOWER(title) LIKE ? OR LOWER(description) LIKE ?)');
    params.push(`%${q}%`, `%${q}%`);
  }
  if (category && category.toLowerCase() !== 'all') {
    conditions.push('category = ?');
    params.push(category);
  }
  if (minRating !== null && Number.isFinite(minRating)) {
    conditions.push('rating >= ?');
    params.push(minRating);
  }

  const rows = db
    .prepare(`SELECT * FROM products WHERE ${conditions.join(' AND ')} ORDER BY created_at DESC, id DESC`)
    .all(...params);

  let products = rows.map(enrichProduct);

  if (minPrice !== null && Number.isFinite(minPrice)) {
    products = products.filter((p) => p.effective_price >= minPrice);
  }
  if (maxPrice !== null && Number.isFinite(maxPrice)) {
    products = products.filter((p) => p.effective_price <= maxPrice);
  }

  if (sort === 'price_asc') {
    products.sort((a, b) => a.effective_price - b.effective_price);
  } else if (sort === 'price_desc') {
    products.sort((a, b) => b.effective_price - a.effective_price);
  } else if (sort === 'rating_desc') {
    products.sort((a, b) => b.rating - a.rating);
  }

  const categories = db
    .prepare('SELECT DISTINCT category FROM products WHERE is_active = 1 ORDER BY category ASC')
    .all()
    .map((r) => r.category);

  return res.json({ products, categories });
});

publicRouter.get('/:id', optionalAuth, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid product id' });
  }

  const row = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
  if (!row || (row.is_active === 0 && req.user?.role !== 'admin')) {
    return res.status(404).json({ error: 'Product not found' });
  }

  const priceHistory = db
    .prepare(
      `SELECT id, recorded_price, price_type, recorded_at
       FROM price_history
       WHERE product_id = ?
         AND recorded_at >= datetime('now', '-30 days')
       ORDER BY recorded_at ASC, id ASC`,
    )
    .all(id);

  let myAlert = null;
  if (req.user) {
    myAlert =
      db
        .prepare('SELECT * FROM price_alerts WHERE user_id = ? AND product_id = ? AND is_active = 1')
        .get(req.user.id, id) || null;
  }

  return res.json({
    product: enrichProduct(row),
    price_history: priceHistory,
    my_alert: myAlert,
  });
});

// ---------- Admin Read / Write Endpoints ----------

adminRouter.use(requireAuth, requireAdmin);

adminRouter.get('/', (_req, res) => {
  const rows = db
    .prepare(
      `SELECT p.*,
              COUNT(CASE WHEN pa.is_active = 1 THEN 1 END) AS active_alert_count,
              ROUND(AVG(CASE WHEN pa.is_active = 1 AND pa.target_price IS NOT NULL THEN pa.target_price END), 2) AS avg_target_price
       FROM products p
       LEFT JOIN price_alerts pa ON pa.product_id = p.id
       GROUP BY p.id
       ORDER BY p.is_active DESC, p.updated_at DESC, p.id DESC`,
    )
    .all();

  return res.json({
    products: rows.map((row) => ({
      ...enrichProduct(row),
      active_alert_count: Number(row.active_alert_count || 0),
      avg_target_price: row.avg_target_price === null ? null : Number(row.avg_target_price),
    })),
  });
});

adminRouter.post('/', (req, res) => {
  const title = String(req.body?.title || '').trim();
  const description = String(req.body?.description || '').trim();
  const category = String(req.body?.category || '').trim();
  const price = Number(req.body?.price);
  const stock = req.body?.stock === undefined ? 0 : Number(req.body.stock);
  const rating = req.body?.rating === undefined ? 0 : Number(req.body.rating);
  const imageUrl = String(
    req.body?.image_url ||
      `https://placehold.co/640x480/0f172a/38bdf8.png?text=${encodeURIComponent(title || 'Product')}`,
  ).trim();

  if (!title || !description || !category) {
    return res.status(400).json({ error: 'title, description, and category are required' });
  }
  if (!Number.isFinite(price) || price <= 0) {
    return res.status(400).json({ error: 'price must be a positive number' });
  }
  if (!Number.isInteger(stock) || stock < 0) {
    return res.status(400).json({ error: 'stock must be a non-negative integer' });
  }
  if (!Number.isFinite(rating) || rating < 0 || rating > 5) {
    return res.status(400).json({ error: 'rating must be between 0 and 5' });
  }

  const createTx = db.transaction(() => {
    const info = db
      .prepare(
        `INSERT INTO products (title, description, category, price, stock, rating, image_url, is_active)
         VALUES (?, ?, ?, ?, ?, ?, ?, 1)`,
      )
      .run(title, description, category, roundPrice(price), stock, rating, imageUrl);

    const productId = Number(info.lastInsertRowid);
    db.prepare(
      `INSERT INTO price_history (product_id, recorded_price, price_type)
       VALUES (?, ?, 'regular')`,
    ).run(productId, roundPrice(price));

    return db.prepare('SELECT * FROM products WHERE id = ?').get(productId);
  });

  const created = createTx();
  return res.status(201).json({ product: enrichProduct(created) });
});

adminRouter.put('/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid product id' });
  }

  const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Product not found' });
  }

  const title = req.body?.title !== undefined ? String(req.body.title).trim() : existing.title;
  const description = req.body?.description !== undefined ? String(req.body.description).trim() : existing.description;
  const category = req.body?.category !== undefined ? String(req.body.category).trim() : existing.category;
  const price = req.body?.price !== undefined ? Number(req.body.price) : existing.price;
  const stock = req.body?.stock !== undefined ? Number(req.body.stock) : existing.stock;
  const rating = req.body?.rating !== undefined ? Number(req.body.rating) : existing.rating;
  const imageUrl = req.body?.image_url !== undefined ? String(req.body.image_url).trim() : existing.image_url;
  const isActive =
    req.body?.is_active !== undefined ? (req.body.is_active ? 1 : 0) : existing.is_active;

  if (!title || !description || !category || !imageUrl) {
    return res.status(400).json({ error: 'title, description, category, and image_url cannot be empty' });
  }
  if (!Number.isFinite(price) || price <= 0) {
    return res.status(400).json({ error: 'price must be a positive number' });
  }
  if (!Number.isInteger(stock) || stock < 0) {
    return res.status(400).json({ error: 'stock must be a non-negative integer' });
  }
  if (!Number.isFinite(rating) || rating < 0 || rating > 5) {
    return res.status(400).json({ error: 'rating must be between 0 and 5' });
  }

  const roundedPrice = roundPrice(price);
  const priceChanged = roundedPrice !== roundPrice(existing.price);

  const updateTx = db.transaction(() => {
    db.prepare(
      `UPDATE products
       SET title = ?, description = ?, category = ?, price = ?, stock = ?, rating = ?, image_url = ?, is_active = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
    ).run(title, description, category, roundedPrice, stock, rating, imageUrl, isActive, id);

    if (priceChanged) {
      db.prepare(
        `INSERT INTO price_history (product_id, recorded_price, price_type)
         VALUES (?, ?, 'regular')`,
      ).run(id, roundedPrice);
    }

    return db.prepare('SELECT * FROM products WHERE id = ?').get(id);
  });

  const updated = updateTx();
  return res.json({ product: enrichProduct(updated), price_changed: priceChanged });
});

adminRouter.patch('/:id/deal', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid product id' });
  }

  const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Product not found' });
  }

  const clearDeal = req.body?.special_price === null || req.body?.special_price === '';
  if (clearDeal) {
    const updated = db.transaction(() => {
      db.prepare(
        `UPDATE products
         SET special_price = NULL, special_price_ends_at = NULL, updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
      ).run(id);
      return db.prepare('SELECT * FROM products WHERE id = ?').get(id);
    })();
    return res.json({ product: enrichProduct(updated) });
  }

  const specialPrice = Number(req.body?.special_price);
  const endsAt = toSqliteTimestamp(req.body?.special_price_ends_at);
  const now = toSqliteTimestamp();

  if (!Number.isFinite(specialPrice) || specialPrice <= 0 || specialPrice >= existing.price) {
    return res.status(400).json({ error: 'special_price must be > 0 and less than regular price' });
  }
  if (!endsAt || endsAt <= now) {
    return res.status(400).json({ error: 'special_price_ends_at must be a valid future timestamp' });
  }

  const roundedSpecial = roundPrice(specialPrice);
  const dealTx = db.transaction(() => {
    db.prepare(
      `UPDATE products
       SET special_price = ?, special_price_ends_at = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
    ).run(roundedSpecial, endsAt, id);

    db.prepare(
      `INSERT INTO price_history (product_id, recorded_price, price_type)
       VALUES (?, ?, 'special')`,
    ).run(id, roundedSpecial);

    return db.prepare('SELECT * FROM products WHERE id = ?').get(id);
  });

  const updated = dealTx();
  return res.json({ product: enrichProduct(updated) });
});

adminRouter.delete('/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid product id' });
  }

  const existing = db.prepare('SELECT id, title FROM products WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Product not found' });
  }

  const referencedInOrders = db
    .prepare('SELECT COUNT(*) AS count FROM order_items WHERE product_id = ?')
    .get(id).count;

  if (referencedInOrders > 0) {
    db.prepare('UPDATE products SET is_active = 0, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(id);
    return res.json({ deleted: false, soft_deactivated: true, id });
  }

  db.prepare('DELETE FROM products WHERE id = ?').run(id);
  return res.json({ deleted: true, soft_deactivated: false, id });
});

module.exports = {
  publicProductsRouter: publicRouter,
  adminProductsRouter: adminRouter,
  enrichProduct,
};
