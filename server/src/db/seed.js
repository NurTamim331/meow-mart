require('dotenv/config');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const bcrypt = require('bcryptjs');
const { db, initDb, toSqliteTimestamp, DB_PATH } = require('./index');

const shouldReset = process.argv.includes('--reset');
const USE_DRIVE_IMAGES = process.env.USE_DRIVE_IMAGES === 'true';

const DATA_DIR = path.resolve(__dirname, '../../data');
const SCRAPED_PRODUCTS_PATH = path.join(DATA_DIR, 'scraped_products.json');
const DRIVE_IMAGES_PATH = path.join(DATA_DIR, 'drive_images.json');

function daysFromNow(days) {
  return toSqliteTimestamp(new Date(Date.now() + days * 24 * 60 * 60 * 1000));
}

function hoursAgo(hours) {
  return toSqliteTimestamp(new Date(Date.now() - hours * 60 * 60 * 1000));
}

function roundPrice(value) {
  return Math.round(Number(value) * 100) / 100;
}

function hashNumber(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[®™©]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

function loadJsonIfExists(filePath, fallback) {
  if (!fs.existsSync(filePath)) return fallback;
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (err) {
    console.warn(`[seed] Warning: failed to parse ${filePath}: ${err.message}`);
    return fallback;
  }
}

function resolveImageUrl(item, driveMap) {
  const slug = item.slug || slugify(item.title);
  const driveEntry = driveMap?.[slug];
  if (USE_DRIVE_IMAGES && driveEntry?.directUrl) {
    return driveEntry.directUrl;
  }
  if (item.image_url && String(item.image_url).trim()) {
    return String(item.image_url).trim();
  }
  if (driveEntry?.directUrl) {
    return driveEntry.directUrl;
  }
  return `https://placehold.co/640x480/0f172a/38bdf8.png?text=${encodeURIComponent(item.title.slice(0, 24))}`;
}

function buildPriceHistory(basePrice, specialPrice, seedKey) {
  const h = hashNumber(seedKey);
  const entryCount = 3 + (h % 3); // 3, 4, or 5 entries per product

  if (specialPrice !== null) {
    const midHigh = roundPrice(basePrice * (1.04 + (h % 5) * 0.01));
    const midDip = roundPrice(Math.max(specialPrice * 1.05, basePrice * 0.91));
    const history = [
      { price: midHigh, type: 'regular', daysOffset: -27 },
      { price: midDip, type: 'special', daysOffset: -19 },
      { price: roundPrice(basePrice), type: 'regular', daysOffset: -11 },
    ];
    if (entryCount >= 5) {
      history.splice(2, 0, { price: roundPrice(basePrice), type: 'regular', daysOffset: -15 });
    }
    history.push({ price: roundPrice(specialPrice), type: 'special', daysOffset: -1 });
    return history;
  }

  const startPrice = roundPrice(basePrice * (1.0 + ((h % 7) * 0.01)));
  const pastSpecial = roundPrice(basePrice * (0.86 + (h % 6) * 0.015));
  const history = [
    { price: startPrice, type: 'regular', daysOffset: -26 },
    { price: pastSpecial, type: 'special', daysOffset: -17 },
  ];
  if (entryCount >= 4) {
    history.push({ price: roundPrice(basePrice * 1.03), type: 'regular', daysOffset: -10 });
  }
  if (entryCount >= 5) {
    history.push({ price: roundPrice(basePrice * 0.94), type: 'special', daysOffset: -6 });
  }
  history.push({ price: roundPrice(basePrice), type: 'regular', daysOffset: -3 });
  return history;
}

const FALLBACK_PRODUCTS = [
  {
    slug: 'keychron-k8-pro-mechanical-keyboard',
    title: 'Keychron K8 Pro Mechanical Keyboard',
    description: 'Hot-swappable QMK/VIA wireless tenkeyless mechanical keyboard with Gateron G Pro Brown switches and aluminum frame.',
    category: 'Keyboards',
    price: 119.0,
    stock: 18,
    rating: 4.8,
    image_url: 'https://placehold.co/640x480/0f172a/38bdf8.png?text=Keychron+K8+Pro',
  },
  {
    slug: 'lofree-flow-low-profile-keyboard',
    title: 'Lofree Flow Low-Profile Keyboard',
    description: 'All-aluminum gasket-mounted low-profile mechanical keyboard with Kailh full POM switches for crisp typing comfort.',
    category: 'Keyboards',
    price: 159.0,
    stock: 9,
    rating: 4.7,
    image_url: 'https://placehold.co/640x480/0f172a/818cf8.png?text=Lofree+Flow',
  },
  {
    slug: 'logitech-mx-master-3s-mouse',
    title: 'Logitech MX Master 3S Mouse',
    description: 'Ergonomic productivity mouse with 8000 DPI track-anywhere sensor, quiet clicks, and MagSpeed electromagnetic scrolling.',
    category: 'Mice',
    price: 99.0,
    stock: 25,
    rating: 4.9,
    image_url: 'https://placehold.co/640x480/0f172a/34d399.png?text=MX+Master+3S',
  },
  {
    slug: 'dell-ultrasharp-27-4k-monitor',
    title: 'Dell UltraSharp 27" 4K USB-C Monitor',
    description: 'IPS Black 4K display with 90W USB-C power delivery, built-in hub, and factory-calibrated sRGB/DCI-P3 color accuracy.',
    category: 'Monitors',
    price: 549.0,
    stock: 6,
    rating: 4.9,
    image_url: 'https://placehold.co/640x480/0f172a/60a5fa.png?text=UltraSharp+27+4K',
  },
  {
    slug: 'benq-screenbar-halo-monitor-light',
    title: 'BenQ ScreenBar Halo Monitor Light',
    description: 'Asymmetric glare-free desk light bar with wireless puck controller and ambient backlight for late-night coding sessions.',
    category: 'Lighting',
    price: 179.0,
    stock: 12,
    rating: 4.8,
    image_url: 'https://placehold.co/640x480/0f172a/fbbf24.png?text=ScreenBar+Halo',
  },
  {
    slug: 'sony-wh-1000xm5-headphones',
    title: 'Sony WH-1000XM5 Headphones',
    description: 'Adaptive noise-canceling wireless over-ear headphones with 30-hour battery life and multipoint Bluetooth pairing.',
    category: 'Audio',
    price: 349.0,
    stock: 11,
    rating: 4.7,
    image_url: 'https://placehold.co/640x480/0f172a/a78bfa.png?text=Sony+XM5',
  },
  {
    slug: 'elgato-wave-3-mic',
    title: 'Elgato Wave:3 USB Condenser Mic',
    description: 'Broadcast-ready cardioid condenser microphone with Clipguard anti-distortion tech and capacitive mute control.',
    category: 'Audio',
    price: 149.0,
    stock: 0,
    rating: 4.6,
    image_url: 'https://placehold.co/640x480/0f172a/f87171.png?text=Elgato+Wave+3',
  },
  {
    slug: 'anker-737-ganprime-120w-charger',
    title: 'Anker 737 GaNPrime 120W Charger',
    description: 'Compact 3-port USB-C/USB-A GaN desk charger capable of fast-charging two laptops and a phone simultaneously.',
    category: 'Chargers/Hubs',
    price: 89.0,
    stock: 32,
    rating: 4.6,
    image_url: 'https://placehold.co/640x480/0f172a/2dd4bf.png?text=Anker+120W+GaN',
  },
  {
    slug: 'orbitkey-wool-felt-desk-mat',
    title: 'Orbitkey Wool Felt Desk Mat',
    description: 'Dual-layer vegan leather and merino wool felt desk mat with built-in document hideaway and magnetic cable holder.',
    category: 'Accessories',
    price: 69.0,
    stock: 20,
    rating: 4.3,
    image_url: 'https://placehold.co/640x480/0f172a/94a3b8.png?text=Orbitkey+Desk+Mat',
  },
  {
    slug: 'satechi-dual-vertical-laptop-stand',
    title: 'Satechi Dual Vertical Laptop Stand',
    description: 'Anodized aluminum vertical stand that holds a laptop and tablet cleanly to free up desk space.',
    category: 'Ergonomics/Stands',
    price: 49.99,
    stock: 19,
    rating: 4.6,
    image_url: 'https://placehold.co/640x480/0f172a/38bdf8.png?text=Laptop+Stand',
  },
];

function resetAllTables() {
  const tables = [
    'messages',
    'order_items',
    'orders',
    'cart_items',
    'notifications',
    'price_alerts',
    'price_history',
    'products',
    'users',
  ];
  for (const table of tables) {
    db.prepare(`DELETE FROM ${table}`).run();
  }
  const hasSeq = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='sqlite_sequence'").get();
  if (hasSeq) {
    db.prepare('DELETE FROM sqlite_sequence').run();
  }
}

const scrapedRaw = loadJsonIfExists(SCRAPED_PRODUCTS_PATH, null);
const driveImagesMap = loadJsonIfExists(DRIVE_IMAGES_PATH, {});
const catalogSource =
  Array.isArray(scrapedRaw) && scrapedRaw.length >= 10 ? scrapedRaw : FALLBACK_PRODUCTS;

// Choose 1 active timed special deal per category (up to 8 deals, guaranteed >= 5)
const dealCategorySet = new Set();
const preparedProducts = catalogSource.map((item, index) => {
  const price = roundPrice(item.price);
  const stock = Number.isInteger(item.stock) ? item.stock : 10;
  const rating = Number.isFinite(Number(item.rating)) ? Math.min(5, Math.max(0, Number(item.rating))) : 4.5;
  const slug = item.slug || slugify(item.title);
  const h = hashNumber(`${slug}:${index}`);

  let specialPrice = null;
  let specialEndsAt = null;
  if (stock > 0 && !dealCategorySet.has(item.category)) {
    dealCategorySet.add(item.category);
    const discountPct = 0.14 + (h % 9) * 0.012; // ~14%–24% off
    specialPrice = roundPrice(price * (1 - discountPct));
    if (specialPrice >= price) specialPrice = roundPrice(price * 0.85);
    const expiryDays = 2 + (h % 6); // 2..7 days ahead
    specialEndsAt = daysFromNow(expiryDays);
  }

  return {
    slug,
    title: String(item.title).trim(),
    description: String(item.description).trim(),
    category: String(item.category).trim(),
    price,
    special_price: specialPrice,
    special_price_ends_at: specialEndsAt,
    stock,
    rating: Number(rating.toFixed(1)),
    image_url: resolveImageUrl(item, driveImagesMap),
    history: buildPriceHistory(price, specialPrice, slug),
  };
});

const adminPasswordFromEnv = Boolean(process.env.SEED_ADMIN_PASSWORD);
const customerPasswordFromEnv = Boolean(process.env.SEED_CUSTOMER_PASSWORD);
const adminPassword = process.env.SEED_ADMIN_PASSWORD || crypto.randomBytes(12).toString('base64url');
const customerPassword = process.env.SEED_CUSTOMER_PASSWORD || crypto.randomBytes(12).toString('base64url');
let insertedAdmin = false;
let insertedCustomer = false;

const runSeed = db.transaction(() => {
  initDb();
  if (shouldReset) {
    resetAllTables();
  }

  // 1. Seed users (idempotent by unique email)
  const insertUser = db.prepare(`
    INSERT OR IGNORE INTO users (name, email, password_hash, role, phone, default_shipping_address)
    VALUES (@name, @email, @password_hash, @role, @phone, @default_shipping_address)
  `);

  const adminPasswordHash = bcrypt.hashSync(adminPassword, 10);
  const customerPasswordHash = bcrypt.hashSync(customerPassword, 10);

  insertedAdmin = insertUser.run({
    name: 'Store Admin',
    email: 'admin@desktech.store',
    password_hash: adminPasswordHash,
    role: 'admin',
    phone: '+1-555-0100',
    default_shipping_address: '100 Commerce Way, Suite 200, Austin, TX',
  }).changes > 0;
  insertedCustomer = insertUser.run({
    name: 'Alex Rivera',
    email: 'alex@example.com',
    password_hash: customerPasswordHash,
    role: 'customer',
    phone: '+1-555-0142',
    default_shipping_address: '742 Evergreen Terrace, Apt 4B, Austin, TX',
  }).changes > 0;
  insertUser.run({
    name: 'Maya Chen',
    email: 'maya@example.com',
    password_hash: customerPasswordHash,
    role: 'customer',
    phone: '+1-555-0198',
    default_shipping_address: '215 Congress Ave, Unit 12, Austin, TX',
  });
  insertUser.run({
    name: 'Jordan Patel',
    email: 'jordan@example.com',
    password_hash: customerPasswordHash,
    role: 'customer',
    phone: '+1-555-0176',
    default_shipping_address: '890 Lamar Blvd, Apt 7C, Austin, TX',
  });

  const adminUser = db.prepare('SELECT id FROM users WHERE email = ?').get('admin@desktech.store');
  const alexUser = db.prepare('SELECT id FROM users WHERE email = ?').get('alex@example.com');
  const mayaUser = db.prepare('SELECT id FROM users WHERE email = ?').get('maya@example.com');
  const jordanUser = db.prepare('SELECT id FROM users WHERE email = ?').get('jordan@example.com');

  // 2. Seed products & 30-day price_history if products table is empty
  const existingProductCount = db.prepare('SELECT COUNT(*) AS count FROM products').get().count;
  if (existingProductCount === 0) {
    const insertProduct = db.prepare(`
      INSERT INTO products (title, description, category, price, special_price, special_price_ends_at, stock, rating, image_url, is_active)
      VALUES (@title, @description, @category, @price, @special_price, @special_price_ends_at, @stock, @rating, @image_url, 1)
    `);
    const insertHistory = db.prepare(`
      INSERT INTO price_history (product_id, recorded_price, price_type, recorded_at)
      VALUES (?, ?, ?, ?)
    `);

    for (const item of preparedProducts) {
      const result = insertProduct.run({
        title: item.title,
        description: item.description,
        category: item.category,
        price: item.price,
        special_price: item.special_price,
        special_price_ends_at: item.special_price_ends_at,
        stock: item.stock,
        rating: item.rating,
        image_url: item.image_url,
      });
      const productId = Number(result.lastInsertRowid);
      for (const h of item.history) {
        insertHistory.run(productId, h.price, h.type, daysFromNow(h.daysOffset));
      }
    }
  }

  const allProducts = db
    .prepare('SELECT id, title, category, price, special_price, stock FROM products WHERE is_active = 1 ORDER BY id ASC')
    .all();
  const dealProducts = allProducts.filter((p) => p.special_price !== null);
  const regularProducts = allProducts.filter((p) => p.special_price === null);
  const inStockProducts = allProducts.filter((p) => p.stock > 0);
  const oosProducts = allProducts.filter((p) => p.stock === 0);

  const effPrice = (p) => roundPrice(p.special_price !== null ? p.special_price : p.price);

  // 3. Seed rich customer price_alerts for Admin avg_target_price demand analytics
  if (db.prepare('SELECT COUNT(*) AS count FROM price_alerts').get().count === 0 && regularProducts.length >= 6) {
    const insertAlert = db.prepare(`
      INSERT OR IGNORE INTO price_alerts (user_id, product_id, target_price, notify_on_30d_low, last_triggered_price, is_active)
      VALUES (?, ?, ?, ?, ?, 1)
    `);

    // Multiple shoppers tracking high-interest regular items (gives rich avg_target_price)
    const watched = regularProducts.slice(0, 6);
    const customers = [alexUser, mayaUser, jordanUser];
    watched.forEach((p, idx) => {
      const base = effPrice(p);
      insertAlert.run(customers[0].id, p.id, roundPrice(base * 0.82), 1, null);
      insertAlert.run(customers[1].id, p.id, roundPrice(base * 0.87), idx % 2 === 0 ? 1 : 0, null);
      if (idx < 3) {
        insertAlert.run(customers[2].id, p.id, roundPrice(base * 0.79), 1, null);
      }
    });

    // Also seed triggered alerts on a couple of active timed deals
    if (dealProducts.length >= 2) {
      insertAlert.run(mayaUser.id, dealProducts[0].id, roundPrice(dealProducts[0].price * 0.9), 1, dealProducts[0].special_price);
      insertAlert.run(alexUser.id, dealProducts[1].id, roundPrice(dealProducts[1].price * 0.88), 1, dealProducts[1].special_price);
    }
  }

  // 4. Seed sample notifications if empty
  if (db.prepare('SELECT COUNT(*) AS count FROM notifications').get().count === 0 && dealProducts.length >= 2) {
    const insertNotification = db.prepare(`
      INSERT INTO notifications (user_id, product_id, type, title, message, is_read, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    const d0 = dealProducts[0];
    const d1 = dealProducts[1];
    const d2 = dealProducts[2] || dealProducts[0];

    insertNotification.run(
      alexUser.id,
      d0.id,
      'lowest_30d_hit',
      '30-Day Lowest Price!',
      `${d0.title} just hit $${Number(d0.special_price).toFixed(2)} (30-day low).`,
      0,
      hoursAgo(2),
    );
    insertNotification.run(
      alexUser.id,
      d1.id,
      'target_price_hit',
      `Deal Live: ${d1.title.slice(0, 36)}`,
      `${d1.title} dropped to $${Number(d1.special_price).toFixed(2)} on a limited-time deal.`,
      1,
      hoursAgo(18),
    );
    insertNotification.run(
      alexUser.id,
      null,
      'order_update',
      'Order Shipped!',
      'Your order PAY-DEMO-1001 has shipped and is on its way.',
      0,
      hoursAgo(26),
    );
    insertNotification.run(
      mayaUser.id,
      d2.id,
      'target_price_hit',
      'Target Price Reached',
      `${d2.title} is now $${Number(d2.special_price).toFixed(2)}, meeting your target price.`,
      0,
      hoursAgo(5),
    );
    insertNotification.run(
      jordanUser.id,
      d0.id,
      'lowest_30d_hit',
      'New 30-Day Low Alert',
      `${d0.title} hit its lowest price in 30 days at $${Number(d0.special_price).toFixed(2)}.`,
      1,
      hoursAgo(12),
    );
  }

  // 5. Seed sample orders & order_items if empty
  let sampleOrderId = null;
  if (db.prepare('SELECT COUNT(*) AS count FROM orders').get().count === 0 && inStockProducts.length >= 5) {
    const insertOrder = db.prepare(`
      INSERT INTO orders (user_id, total_amount, status, shipping_name, shipping_address, shipping_phone, payment_ref, payment_card_last4, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insertOrderItem = db.prepare(`
      INSERT INTO order_items (order_id, product_id, product_title_snapshot, unit_price_at_purchase, quantity)
      VALUES (?, ?, ?, ?, ?)
    `);

    const p1 = inStockProducts[0];
    const p2 = inStockProducts[1];
    const o1Total = roundPrice(effPrice(p1) + effPrice(p2));
    sampleOrderId = Number(
      insertOrder.run(
        alexUser.id,
        o1Total,
        'Shipped',
        'Alex Rivera',
        '742 Evergreen Terrace, Apt 4B, Austin, TX',
        '+1-555-0142',
        'PAY-DEMO-1001',
        '4242',
        daysFromNow(-3),
      ).lastInsertRowid,
    );
    insertOrderItem.run(sampleOrderId, p1.id, p1.title, effPrice(p1), 1);
    insertOrderItem.run(sampleOrderId, p2.id, p2.title, effPrice(p2), 1);

    const p3 = inStockProducts[2];
    const o2Total = roundPrice(effPrice(p3) * 2);
    const o2Id = Number(
      insertOrder.run(
        mayaUser.id,
        o2Total,
        'Delivered',
        'Maya Chen',
        '215 Congress Ave, Unit 12, Austin, TX',
        '+1-555-0198',
        'PAY-DEMO-1002',
        '1881',
        daysFromNow(-9),
      ).lastInsertRowid,
    );
    insertOrderItem.run(o2Id, p3.id, p3.title, effPrice(p3), 2);

    const p4 = inStockProducts[3];
    const p5 = inStockProducts[4];
    const o3Total = roundPrice(effPrice(p4) + effPrice(p5));
    const o3Id = Number(
      insertOrder.run(
        jordanUser.id,
        o3Total,
        'Processing',
        'Jordan Patel',
        '890 Lamar Blvd, Apt 7C, Austin, TX',
        '+1-555-0176',
        'PAY-DEMO-1003',
        '4242',
        daysFromNow(-1),
      ).lastInsertRowid,
    );
    insertOrderItem.run(o3Id, p4.id, p4.title, effPrice(p4), 1);
    insertOrderItem.run(o3Id, p5.id, p5.title, effPrice(p5), 1);
  }

  // 6. Seed sample Customer <-> Admin support chat threads if empty
  if (db.prepare('SELECT COUNT(*) AS count FROM messages').get().count === 0 && allProducts.length >= 2) {
    const insertMsg = db.prepare(`
      INSERT INTO messages (customer_id, sender_id, sender_role, body, product_id, order_id, is_read, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const featured = allProducts.find((p) => p.category === 'Monitors') || allProducts[0];
    const oosItem = oosProducts[0] || allProducts[1];

    insertMsg.run(
      alexUser.id,
      alexUser.id,
      'customer',
      `Hi! Does the ${featured.title} include a USB-C cable rated for power delivery in the box?`,
      featured.id,
      null,
      1,
      hoursAgo(6),
    );
    insertMsg.run(
      alexUser.id,
      adminUser.id,
      'admin',
      'Hi Alex! Yes, it includes a braided USB-C display/power cable right in the box so you can plug in with a single cord.',
      featured.id,
      sampleOrderId,
      0,
      hoursAgo(5),
    );
    insertMsg.run(
      alexUser.id,
      alexUser.id,
      'customer',
      'Awesome, thanks! Also when will my shipped order arrive?',
      null,
      sampleOrderId,
      1,
      hoursAgo(4),
    );
    insertMsg.run(
      mayaUser.id,
      mayaUser.id,
      'customer',
      `Hello, do you have an ETA for restocking the ${oosItem.title}? I set a price alert for it!`,
      oosItem.id,
      null,
      0,
      hoursAgo(2),
    );
  }
});

runSeed();

const counts = {
  users: db.prepare('SELECT COUNT(*) AS c FROM users').get().c,
  products: db.prepare('SELECT COUNT(*) AS c FROM products').get().c,
  active_deals: db
    .prepare("SELECT COUNT(*) AS c FROM products WHERE special_price IS NOT NULL AND special_price_ends_at > datetime('now')")
    .get().c,
  out_of_stock: db.prepare('SELECT COUNT(*) AS c FROM products WHERE stock = 0').get().c,
  categories: db.prepare('SELECT COUNT(DISTINCT category) AS c FROM products').get().c,
  price_history: db.prepare('SELECT COUNT(*) AS c FROM price_history').get().c,
  price_alerts: db.prepare('SELECT COUNT(*) AS c FROM price_alerts').get().c,
  notifications: db.prepare('SELECT COUNT(*) AS c FROM notifications').get().c,
  orders: db.prepare('SELECT COUNT(*) AS c FROM orders').get().c,
  order_items: db.prepare('SELECT COUNT(*) AS c FROM order_items').get().c,
  messages: db.prepare('SELECT COUNT(*) AS c FROM messages').get().c,
};

console.log(`Seed complete (${shouldReset ? 'reset' : 'idempotent'}) at ${DB_PATH}`);
console.log(`Catalog source: ${Array.isArray(scrapedRaw) && scrapedRaw.length >= 10 ? SCRAPED_PRODUCTS_PATH : 'built-in fallback'}`);
console.log(`Image mode: ${USE_DRIVE_IMAGES ? 'Google Drive direct URLs' : 'Verified source CDN URLs (Drive IDs saved in server/data/drive_images.json)'}`);
console.log('Row counts:', counts);
console.log('Seeded accounts:');
if (insertedAdmin) {
  console.log(`  Admin:    admin@desktech.store / ${adminPasswordFromEnv ? '(from SEED_ADMIN_PASSWORD)' : adminPassword}`);
} else {
  console.log('  Admin:    admin@desktech.store (already existed; password unchanged)');
}
if (insertedCustomer) {
  console.log(`  Customer: alex@example.com, maya@example.com, jordan@example.com / ${customerPasswordFromEnv ? '(from SEED_CUSTOMER_PASSWORD)' : customerPassword}`);
} else {
  console.log('  Customer: alex@example.com, maya@example.com, jordan@example.com (already existed; passwords unchanged)');
}
