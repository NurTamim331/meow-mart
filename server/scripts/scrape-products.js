/**
 * Repeatable public catalog collector for Meow Mart (Desk & Tech Gear).
 *
 * Collects legitimately accessible public product JSON feeds (Shopify /products.json)
 * from real desk & tech gear brands, normalizes fields into the Meow Mart schema,
 * enforces strict category quotas (48 products across 8 categories), respects rate
 * limits, and NEVER bypasses CAPTCHAs, logins, or anti-bot gates.
 *
 * Usage:
 *   node server/scripts/scrape-products.js
 *   node server/scripts/scrape-products.js --download-images
 */

const fs = require('node:fs');
const path = require('node:path');

const DATA_DIR = path.resolve(__dirname, '../data');
const OUTPUT_JSON = path.join(DATA_DIR, 'scraped_products.json');
const TMP_IMAGES_DIR = path.resolve(__dirname, '.tmp-images');
const SHOULD_DOWNLOAD_IMAGES = process.argv.includes('--download-images');

const USER_AGENT = 'MeowMartCatalogCollector/1.0 (+https://github.com/NurTamim331/meow-mart; GED-1005-Academic-Project)';
const REQUEST_TIMEOUT_MS = 12000;
const RATE_LIMIT_DELAY_MS = 450;

const CATEGORIES = [
  'Keyboards',
  'Mice',
  'Monitors',
  'Audio',
  'Lighting',
  'Ergonomics/Stands',
  'Chargers/Hubs',
  'Accessories',
];

const TARGET_PER_CATEGORY = 6; // 6 * 8 = 48 products

const SOURCES = [
  { vendor: 'Keychron', baseUrl: 'https://www.keychron.com', pages: 3, hintCategories: ['Keyboards', 'Mice', 'Accessories'] },
  { vendor: 'Lofree', baseUrl: 'https://www.lofree.co', pages: 2, hintCategories: ['Keyboards', 'Mice', 'Lighting', 'Accessories'] },
  { vendor: 'Epomaker', baseUrl: 'https://epomaker.com', pages: 2, hintCategories: ['Keyboards', 'Mice', 'Audio', 'Accessories'] },
  { vendor: 'INNOCN', baseUrl: 'https://innocn.com', pages: 2, hintCategories: ['Monitors'] },
  { vendor: 'ARZOPA', baseUrl: 'https://www.arzopa.com', pages: 2, hintCategories: ['Monitors'] },
  { vendor: 'Soundcore', baseUrl: 'https://us.soundcore.com', pages: 2, hintCategories: ['Audio'] },
  { vendor: 'ShenzhenAudio', baseUrl: 'https://shenzhenaudio.com', pages: 2, hintCategories: ['Audio'] },
  { vendor: 'LitONES', baseUrl: 'https://www.litones.com', pages: 2, hintCategories: ['Lighting'] },
  { vendor: 'HumanCentric', baseUrl: 'https://www.humancentric.com', pages: 2, hintCategories: ['Lighting', 'Ergonomics/Stands', 'Accessories'] },
  { vendor: 'Branch', baseUrl: 'https://www.branchfurniture.com', pages: 2, hintCategories: ['Ergonomics/Stands'] },
  { vendor: 'VIVO', baseUrl: 'https://vivo-us.com', pages: 2, hintCategories: ['Ergonomics/Stands'] },
  { vendor: 'Twelve South', baseUrl: 'https://www.twelvesouth.com', pages: 2, hintCategories: ['Ergonomics/Stands', 'Chargers/Hubs', 'Accessories'] },
  { vendor: 'Satechi', baseUrl: 'https://satechi.net', pages: 3, hintCategories: ['Chargers/Hubs', 'Ergonomics/Stands', 'Keyboards', 'Mice', 'Accessories'] },
  { vendor: 'UGREEN', baseUrl: 'https://www.ugreen.com', pages: 3, hintCategories: ['Chargers/Hubs', 'Ergonomics/Stands', 'Accessories'] },
  { vendor: 'Orbitkey', baseUrl: 'https://www.orbitkey.com', pages: 2, hintCategories: ['Accessories', 'Ergonomics/Stands'] },
];

const EXCLUDE_TITLE_REGEX = new RegExp(
  [
    'gift card',
    'shipping protection',
    'warranty',
    'insurance',
    'carebox',
    'protection plan',
    'mystery box',
    'christmas',
    'xmas',
    'halloween',
    'easter',
    'holiday tree',
    'string light',
    'curtain light',
    'net light',
    'icicle',
    'fairy light',
    'outdoor',
    'garden',
    'solar',
    'pathway',
    'replacement',
    'spare part',
    'keycap',
    'switch set',
    'switches pack',
    'stabilizer',
    'lubricant',
    'lube',
    'pcb',
    'plate only',
    'case only',
    'foam',
    'screw',
    'spring',
    'o-ring',
    'puller',
    'sticker',
    'badge',
    'shirt',
    'hoodie',
    'hat',
    'cap',
    'mug',
    'coaster',
    'umbrella',
    'bottle',
    'tote',
    'backpack',
    'luggage',
    'wallet',
    'lipstick',
    'glamor',
    'gloss',
    'key organizer',
    'key ring',
    'keychain',
    'car mount',
    'car charger',
    'bike',
    'scooter',
    'lawn',
    'end cap',
    'sample',
    'swatch',
    'fabric',
    'caster',
    'wheel set',
    'trackball \\d+mm',
    'eartip',
    'earpad',
    'ear cushion',
    'carry case',
    'carrying case',
    'pouch',
    'sleeve',
    'screen protector',
    'tempered glass',
    'phone case',
    'watch band',
    'strap',
    'adapter tip',
    'dust plug',
    'silicone',
    'bundle',
    '\\+\\s*',
    'refurbished',
    'open box',
    'used ',
    'pre-order',
    'deposit',
    'subscription',
    'fee',
    'test product',
    'do not buy',
  ].join('|'),
  'i',
);

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[®™©]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

function stripHtml(html) {
  return String(html || '')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&ndash;|&mdash;/gi, '-')
    .replace(/PRE-ORDER NOTICE:.*?Thank you for your patience\.?/gi, '')
    .replace(/Bulk Headphones,\s*Earbuds,\s*and Speakers for Business\s*>+/gi, '')
    .replace(/B2B Exclusive Model\s*·?\s*Available Through Authorized Partners/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function truncateDescription(text, maxLen = 280) {
  const clean = stripHtml(text);
  if (clean.length <= maxLen) return clean;
  const sliced = clean.slice(0, maxLen);
  const lastSpace = sliced.lastIndexOf(' ');
  const trimmed = lastSpace > 120 ? sliced.slice(0, lastSpace) : sliced;
  return trimmed.replace(/[,;:\s-]+$/, '') + '...';
}

function hashNumber(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function classifyProduct(vendor, product) {
  const title = String(product.title || '');
  const pType = String(product.product_type || '');
  const tags = Array.isArray(product.tags) ? product.tags.join(' ') : String(product.tags || '');
  const hay = `${title} ${pType} ${tags}`.toLowerCase();

  // Keyboards
  if (
    /\b(mechanical keyboard|wireless keyboard|keyboard|keypad|numpad)\b/i.test(title) &&
    !/desk mat|wrist rest|keyboard cover|keyboard case|dust cover|stand/i.test(title)
  ) {
    return 'Keyboards';
  }

  // Mice
  if (
    /\b(mouse|mice|trackball)\b/i.test(title) &&
    !/mouse pad|mousepad|desk mat|wrist rest|skate|grip|feet|cable/i.test(title)
  ) {
    return 'Mice';
  }

  // Monitors
  if (
    /\b(monitor|display)\b/i.test(title) &&
    !/monitor arm|monitor stand|monitor riser|monitor light|light bar|lamp|adapter|cable|hub|dock|hood|mount|shelf/i.test(title)
  ) {
    return 'Monitors';
  }

  // Lighting
  if (
    vendor === 'LitONES' ||
    /\b(screenbar|monitor light|light bar|desk lamp|task lamp|led lamp|ambient light|bias light|work light|reading lamp|table lamp|backlight|video conference light|comforglow|easeglow|eyeglow)\b/i.test(hay)
  ) {
    if (
      !/tree|christmas|outdoor|garden|solar|curtain|string|patio|yard|garage|flood|tripod only|replacement|mount only|adapter/i.test(hay) &&
      (vendor === 'LitONES' || /\b(light|lamp|bar|led|glow)\b/i.test(title))
    ) {
      return 'Lighting';
    }
  }

  // Audio
  if (
    /\b(headphone|headphones|headset|earbud|earbuds|earphone|earphones|iem|speaker|speakers|microphone|mic|dac|amplifier|soundbar)\b/i.test(title) &&
    !/case|cable|stand|tip|cushion|pad|adapter/i.test(title)
  ) {
    return 'Audio';
  }

  // Ergonomics/Stands
  if (
    /\b(monitor arm|laptop stand|tablet stand|phone stand|riser|ergonomic chair|office chair|standing desk|footrest|headphone stand|vertical stand|dock stand|desk shelf|under-desk|keyboard tray)\b/i.test(title) &&
    !/charger|magsafe|qi2|wireless charging/i.test(title)
  ) {
    return 'Ergonomics/Stands';
  }

  // Chargers/Hubs
  if (
    /\b(gan|charger|charging station|power bank|docking station|thunderbolt|usb-c hub|multiport|adapter|dock|wireless charger|magsafe|qi2|power strip|surge protector)\b/i.test(title) &&
    !/cable only|lanyard|case|pouch|vesa|monitor mount|arm adapter|mount adapter/i.test(title)
  ) {
    return 'Chargers/Hubs';
  }

  // Accessories (desk mats, mouse pads, wrist rests, cable organizers, sleeves/trays, etc.)
  if (
    /\b(desk mat|mouse pad|mousepad|wrist rest|cable organizer|cable management|cable clip|cable holder|desk organizer|desk tray|pen tray|valet tray|organizer|braided cable|usb-c cable|coiled cable|aviator cable|ssd enclosure|card reader)\b/i.test(title)
  ) {
    return 'Accessories';
  }

  // Vendor-specific gentle fallbacks
  if (vendor === 'INNOCN' || vendor === 'ARZOPA') {
    if (/\b(hz|4k|oled|ips|qhd|fhd|inch|"|”)\b/i.test(title)) return 'Monitors';
  }

  return null;
}

function getNormalizedImageUrl(src) {
  if (!src) return null;
  let url = src.startsWith('//') ? `https:${src}` : src;
  // Request a crisp, reasonably sized image from Shopify CDN for faster downloads & Drive storage
  if (url.includes('cdn.shopify.com')) {
    const u = new URL(url);
    u.searchParams.set('width', '900');
    url = u.toString();
  }
  return url;
}

async function fetchJsonWithTimeout(url) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'application/json',
      },
    });
    const ct = res.headers.get('content-type') || '';
    if (res.status === 429 || res.status === 403) {
      return { ok: false, status: res.status, reason: 'rate-limited-or-forbidden' };
    }
    if (!res.ok || !ct.includes('json')) {
      return { ok: false, status: res.status, reason: `unexpected content-type: ${ct}` };
    }
    const data = await res.json();
    return { ok: true, status: res.status, data };
  } catch (err) {
    return { ok: false, status: 0, reason: err.message };
  } finally {
    clearTimeout(timer);
  }
}

function priceRangeOk(category, price) {
  if (!Number.isFinite(price) || price <= 0) return false;
  switch (category) {
    case 'Monitors':
      return price >= 75 && price <= 1600;
    case 'Keyboards':
      return price >= 35 && price <= 400;
    case 'Mice':
      return price >= 25 && price <= 220;
    case 'Audio':
      return price >= 25 && price <= 600;
    case 'Lighting':
      return price >= 20 && price <= 300;
    case 'Ergonomics/Stands':
      return price >= 25 && price <= 800;
    case 'Chargers/Hubs':
      return price >= 20 && price <= 380;
    case 'Accessories':
      return price >= 15 && price <= 180;
    default:
      return price >= 15 && price <= 1500;
  }
}

async function collectProducts() {
  const buckets = new Map();
  for (const cat of CATEGORIES) buckets.set(cat, []);

  const seenTitles = new Set();
  const seenSlugs = new Set();

  for (const source of SOURCES) {
    // Skip source early if all its hinted categories are already full
    const stillNeedsSource = source.hintCategories.some((c) => buckets.get(c).length < TARGET_PER_CATEGORY);
    if (!stillNeedsSource) continue;

    console.log(`[scrape] Fetching ${source.vendor} (${source.baseUrl})...`);
    for (let page = 1; page <= source.pages; page += 1) {
      const url = `${source.baseUrl}/products.json?limit=50&page=${page}`;
      const result = await fetchJsonWithTimeout(url);
      if (!result.ok) {
        console.warn(`  [skip] ${source.vendor} page ${page}: ${result.status} ${result.reason}`);
        break;
      }

      const rawProducts = Array.isArray(result.data?.products) ? result.data.products : [];
      if (rawProducts.length === 0) break;

      let addedThisPage = 0;
      for (const p of rawProducts) {
        const title = String(p.title || '').replace(/\s+/g, ' ').trim();
        if (!title || title.length < 6 || title.length > 95) continue;
        if (EXCLUDE_TITLE_REGEX.test(title)) continue;

        const normTitle = title.toLowerCase();
        const slug = slugify(title);
        if (!slug || seenTitles.has(normTitle) || seenSlugs.has(slug)) continue;

        const category = classifyProduct(source.vendor, p);
        if (!category) continue;

        const bucket = buckets.get(category);
        if (bucket.length >= TARGET_PER_CATEGORY) continue;

        // Avoid letting one vendor monopolize a category unless needed
        const vendorCountInCat = bucket.filter((item) => item.source_vendor === source.vendor).length;
        const maxPerVendor =
          category === 'Lighting' ? 5 : category === 'Monitors' ? 4 : category === 'Accessories' || category === 'Chargers/Hubs' ? 2 : 3;
        if (vendorCountInCat >= maxPerVendor) continue;

        const variants = Array.isArray(p.variants) ? p.variants : [];
        const variantWithPrice = variants.find((v) => Number(v.price) > 0);
        if (!variantWithPrice) continue;
        const price = Math.round(Number(variantWithPrice.price) * 100) / 100;
        if (!priceRangeOk(category, price)) continue;

        const rawImage = p.images?.[0]?.src;
        const imageUrl = getNormalizedImageUrl(rawImage);
        if (!imageUrl) continue;

        let description = truncateDescription(p.body_html || '');
        if (description.length < 30) {
          const cleanTitle = title.replace(/\s*\|\s*/g, ' ').replace(/\s+/g, ' ').trim();
          const prefix = cleanTitle.toLowerCase().startsWith(source.vendor.toLowerCase()) ? '' : `${source.vendor} `;
          description = `${prefix}${cleanTitle} — curated desk and tech gear engineered for clean, ergonomic, high-focus workspaces.`;
        }

        const sourceUrl = p.handle ? `${source.baseUrl}/products/${p.handle}` : source.baseUrl;
        const seedHash = hashNumber(`${source.vendor}:${slug}`);
        const stock = 4 + (seedHash % 31); // 4..34 initially; we mark 3 items out-of-stock below
        const rating = Number((4.1 + (seedHash % 9) * 0.1).toFixed(1)); // 4.1..4.9

        bucket.push({
          slug,
          title,
          description,
          category,
          price,
          stock,
          rating,
          image_url: imageUrl,
          source_url: sourceUrl,
          source_vendor: source.vendor,
        });

        seenTitles.add(normTitle);
        seenSlugs.add(slug);
        addedThisPage += 1;
      }

      console.log(`  page ${page}: +${addedThisPage} curated (${rawProducts.length} inspected)`);
      await sleep(RATE_LIMIT_DELAY_MS);
    }
  }

  // Flatten in category order and set 3 realistic out-of-stock items
  const finalProducts = [];
  for (const cat of CATEGORIES) {
    finalProducts.push(...buckets.get(cat));
  }

  // Deterministically pick 3 spread-out products across distinct categories as out of stock (stock = 0)
  const oosIndices = [3, 19, 34].filter((i) => i < finalProducts.length);
  for (const idx of oosIndices) {
    finalProducts[idx].stock = 0;
  }

  console.log('\n[scrape] Category summary:');
  for (const cat of CATEGORIES) {
    console.log(`  ${cat.padEnd(20)} ${buckets.get(cat).length}`);
  }
  console.log(`  ${'TOTAL'.padEnd(20)} ${finalProducts.length}`);

  return finalProducts;
}

function extFromContentType(ct, fallbackUrl) {
  const lower = String(ct || '').toLowerCase();
  if (lower.includes('image/png')) return '.png';
  if (lower.includes('image/webp')) return '.webp';
  if (lower.includes('image/jpeg') || lower.includes('image/jpg')) return '.jpg';
  if (lower.includes('image/gif')) return '.gif';
  const match = String(fallbackUrl || '').match(/\.(png|jpe?g|webp|gif)(\?|$)/i);
  if (match) {
    const ext = match[1].toLowerCase();
    return ext === 'jpeg' ? '.jpg' : `.${ext}`;
  }
  return '.jpg';
}

async function downloadImages(products) {
  fs.mkdirSync(TMP_IMAGES_DIR, { recursive: true });
  const manifest = [];
  let okCount = 0;

  console.log(`\n[images] Downloading ${products.length} images to ${TMP_IMAGES_DIR}...`);
  for (let i = 0; i < products.length; i += 1) {
    const prod = products[i];
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 15000);
      const res = await fetch(prod.image_url, {
        signal: ctrl.signal,
        headers: { 'User-Agent': USER_AGENT, Accept: 'image/*' },
      });
      clearTimeout(timer);

      if (!res.ok) {
        console.warn(`  [fail] (${i + 1}/${products.length}) ${prod.slug}: HTTP ${res.status}`);
        continue;
      }

      const ct = res.headers.get('content-type') || '';
      if (!ct.toLowerCase().startsWith('image/')) {
        console.warn(`  [fail] (${i + 1}/${products.length}) ${prod.slug}: non-image content-type ${ct}`);
        continue;
      }

      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 1024) {
        console.warn(`  [fail] (${i + 1}/${products.length}) ${prod.slug}: tiny file (${buf.length} bytes)`);
        continue;
      }

      const ext = extFromContentType(ct, prod.image_url);
      const filename = `${prod.slug}${ext}`;
      const filePath = path.join(TMP_IMAGES_DIR, filename);
      fs.writeFileSync(filePath, buf);
      okCount += 1;
      manifest.push({ slug: prod.slug, filename, filePath, contentType: ct.split(';')[0], bytes: buf.length });
      if ((i + 1) % 8 === 0 || i === products.length - 1) {
        console.log(`  downloaded ${okCount}/${i + 1} (latest: ${filename}, ${Math.round(buf.length / 1024)} KB)`);
      }
      await sleep(120);
    } catch (err) {
      console.warn(`  [fail] (${i + 1}/${products.length}) ${prod.slug}: ${err.message}`);
    }
  }

  fs.writeFileSync(path.join(TMP_IMAGES_DIR, '_manifest.json'), JSON.stringify(manifest, null, 2));
  console.log(`[images] Downloaded ${okCount}/${products.length} images successfully.`);
  return manifest;
}

async function main() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const products = await collectProducts();
  if (products.length < 30) {
    throw new Error(`Collected only ${products.length} products; expected at least 36.`);
  }
  fs.writeFileSync(OUTPUT_JSON, JSON.stringify(products, null, 2), 'utf8');
  console.log(`[scrape] Saved ${products.length} products to ${OUTPUT_JSON}`);

  if (SHOULD_DOWNLOAD_IMAGES) {
    await downloadImages(products);
  }
}

main().catch((err) => {
  console.error('[scrape] ERROR:', err);
  process.exit(1);
});
