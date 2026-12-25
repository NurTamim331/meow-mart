# Meow Mart — Desk & Tech Gear E-Commerce Platform Documentation

> **Course Context:** GED 1005 — AI & Prompt Literacy  
> **Repository:** [`https://github.com/NurTamim331/meow-mart.git`](https://github.com/NurTamim331/meow-mart.git)  
> **Current Milestone:** Slice 3 — Core UI (Obsidian & Electric Lime Redesign; Auth, Catalog, 30-Day Price History & Admin Inventory)  
> **Source of Truth for V1 Contract:** [`SPEC.md`](./SPEC.md) · **AI Prompt Log:** [`prompts.md`](./prompts.md)

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Full Feature List (Implemented vs. Planned Next)](#2-full-feature-list-implemented-vs-planned-next)
3. [Detailed Feature Breakdown & Step-by-Step Usage](#3-detailed-feature-breakdown--step-by-step-usage)
4. [Authentication, Roles & Demo Data](#4-authentication-roles--demo-data)
5. [Technical Architecture](#5-technical-architecture)
6. [Product Data Scraping & Google Drive Image Hosting](#6-product-data-scraping--google-drive-image-hosting)
7. [Automated Testing & GitHub Workflow](#7-automated-testing--github-workflow)
8. [Windows Environment Notes & Troubleshooting](#8-windows-environment-notes--troubleshooting)

---

## 1. Project Overview

**Meow Mart** (*Desk & Tech Gear Store*) is a full-stack, single-merchant specialty e-commerce web application built for **GED 1005 (AI & Prompt Literacy)**. It sells curated workstation hardware—mechanical keyboards, ergonomic mice, monitors, lighting, studio audio, chargers, and desk accessories—while solving a common online shopping dilemma: *is today's price actually a good deal?*

### Business Model & Roles

- **Single-Store Specialty Retail:** One merchant (**Store Admin**) manages the entire catalog, stock levels, pricing, timed promotions, order fulfillment, and customer support. This avoids multi-vendor payout and split-shipment complexity while covering every core e-commerce workflow.
- **Two User Roles:**
  - **Customer (`customer`):** Can browse publicly, register/manage an account, inspect 30-day price histories, and (in upcoming slices) set price alerts, maintain a database-persisted cart, complete simulated checkout, track orders, and chat live with support.
  - **Store Admin (`admin`):** Pre-seeded merchant role with full CRUD inventory control, visibility into buyer price-demand analytics (`active_alert_count` and `avg_target_price`), timed special deal management, and (in upcoming slices) order fulfillment and a live support inbox.

### Project Goals

1. Demonstrate a disciplined **AI-assisted, spec-first, vertical-slice workflow**: `SPEC.md` → Slice 1 (Skeleton) → Slice 2 (Data & Auth / Core API) → Slice 3 (Connected Core UI).
2. Keep local setup friction near zero using SQLite (`better-sqlite3`), deterministic seeding, and no external API keys required for grading.
3. Deliver a genuinely distinctive **Headline Feature**: the **Two-Sided Smart Price Tracker & Timed Special Deals**.

---

## 2. Full Feature List (Implemented vs. Planned Next)

### V1 Core Pillars & Headline Feature

| # | Pillar / Feature | Status | Summary |
| :--- | :--- | :--- | :--- |
| **1** | **User Accounts & Role-Based Profiles** | **Implemented (Slice 2–3)** | Public Customer registration (forced `customer` role), JWT sign-in, session validation on reload, profile management (`name`, `phone`, `default_shipping_address`), role-guarded routes. |
| **2** | **Product Catalog Search/Filtering & Admin Inventory** | **Implemented (Slice 2–3)** | Public catalog with keyword search, category filter, effective min/max price filter, min rating filter, sorting, Out of Stock badges; Admin CRUD, stock control, and soft-deactivation for ordered products. |
| **3** | **Headline Feature: Two-Sided Smart Price Tracker & Timed Special Deals** | **Partially Implemented** | **Implemented:** Dynamic `effective_price`, 30-day `lowest_price_30d`, `is_lowest_30d` badges, 30-day price history timeline, Admin demand metrics (`active_alert_count`, `avg_target_price`), and Admin launch/clear timed deal modal + `price_history` logging.<br>**Planned Next:** Customer alert editor (`POST /api/alerts`), **My Price Alerts** page (`GET /api/alerts/me`, `DELETE /api/alerts/:id`), automatic alert evaluation + deduplication on price drops/deals, and real-time `alert:price_drop` push alerts. |
| **4** | **DB-Persisted Cart, Atomic Simulated Checkout & Order Tracking** | **Planned Next** | Schema (`cart_items`, `orders`, `order_items`) and sample seed data are already in SQLite; API routes and UI (cart, simulated card gateway with declined card `0002`, atomic `db.transaction()` stock & `expectedTotal` check, customer/admin order tracking) are next. |
| **5** | **Real-Time Support Messaging & In-App Notifications (Socket.IO)** | **Planned Next** | Schema (`messages`, `notifications`) and Socket.IO transport/Vite proxy are wired; JWT socket handshake, `user:<id>` / `admin:inbox` rooms, 1-to-1 chat UI, and persistent notification bell inbox are next. |

### Explicitly Out of Scope for V1 (per `SPEC.md`)

- OAuth / social login, 2FA, or email-based password reset flows.
- External email or SMS services (SMTP, SendGrid, Resend, Twilio).
- Customer-authored text reviews or star-rating submission/moderation (`rating` is seeded/Admin-set `0.0–5.0`).
- Heavy BI charting dashboards (Admin uses lean inventory, orders, and support views).
- Multi-vendor seller storefronts or split payouts.
- External Stripe/PayPal keys, coupon codes, loyalty points, or automated refunds.
- In-store exploration mini-game (evaluated during discovery and deferred in favor of the Smart Price Tracker).

---

## 3. Detailed Feature Breakdown & Step-by-Step Usage

### 3.1 Accounts & Role-Based Profiles

**Files:** `server/src/routes/auth.js`, `server/src/middleware/auth.js`, `client/src/context/AuthContext.jsx`, `client/src/pages/AuthPage.jsx`, `client/src/pages/ProfilePage.jsx`, `client/src/components/ProtectedRoute.jsx`

#### How to Register a Customer Account
1. Click **Sign Up** in the top navigation bar (navigates to `/register`).
2. Enter **Full Name**, **Email**, **Password** (minimum 6 characters), and optionally **Phone** and **Default Shipping Address**.
3. Submit **Create Account**. The backend hashes the password with `bcryptjs` (10 rounds), forces `role = 'customer'`, inserts the user into SQLite, and returns `{ token, user }`.
4. Trying to register an existing email returns `409 Conflict` (`Email is already registered`).

#### How to Sign In (Including Quick Demo Fill)
1. Click **Sign In** (`/login`).
2. Either type credentials manually or click **Fill** under **Quick Demo Credentials** for **Store Admin** or **Demo Customer**.
3. Click **Sign In**. On success, the JWT is stored in `localStorage` under `dtg_auth_token`, Admins redirect to `/admin/products`, and Customers redirect to `/`.
4. Refreshing the page triggers `GET /api/auth/me` via `AuthContext` to restore the active session.

#### How to Edit Your Profile
1. Sign in and click **Profile** in the navbar (`/profile`).
2. Update **Full Name**, **Phone**, or **Default Shipping Address**.
3. Click **Save Changes** (`PUT /api/auth/profile`). Changes persist immediately in SQLite and update the navbar display name.

---

### 3.2 Public Catalog Search & Filtering

**Files:** `server/src/routes/products.js` (`publicProductsRouter`), `client/src/pages/CatalogPage.jsx`

#### How to Search & Filter Products
1. Open the home storefront (`/`). Only active products (`is_active = 1`) are returned.
2. Use the filter toolbar (debounced `180ms` against `GET /api/products`):
   - **Search:** Matches substrings in product `title` or `description` (`?q=`).
   - **Category:** Dynamically populated from distinct active categories in SQLite (`?category=`).
   - **Min $ / Max $:** Filters against each product's server-computed **`effective_price`** (active timed deal price if running, otherwise regular `price`), not just the base price (`?minPrice=&maxPrice=`).
   - **Min Rating:** Filters `rating >= value` (`4.0+`, `4.5+`, `4.8+`).
   - **Sort By:** `Newest`, `Price: Low → High`, `Price: High → Low`, or `Highest Rated` (`?sort=`).
3. Click **Reset filters** to clear all inputs and restore the full catalog.

#### Card Badges & Stock Status
- **Save $X.XX** (amber pill): Shown when `deal_active` is `true` (`special_price` exists and `special_price_ends_at > CURRENT_TIMESTAMP` UTC). Includes countdown text (e.g., `3d 23h left`).
- **30d Low** (emerald pill): Shown when `effective_price <= lowest_price_30d`.
- **Out of Stock** (rose pill): Shown when `stock === 0`.

---

### 3.3 Product Detail & 30-Day Price History

**Files:** `server/src/routes/products.js` (`GET /api/products/:id`), `client/src/pages/ProductDetailPage.jsx`, `client/src/lib/pricing.js`

#### How to Inspect a Product's Price History
1. Click any product card in the catalog to navigate to `/products/:id`.
2. Review the pricing summary card:
   - Live **`effective_price`** (with strikethrough regular `price` if a timed deal is active).
   - **30-Day Lowest Price** computed from the last 30 days of `price_history` combined with current `effective_price`.
   - **Deal Expires** timestamp (converted from SQLite UTC to local time) or regular list price.
3. Scroll to **30-Day Price History** to view every recorded change over the past 30 days as horizontal bars color-coded by status:
   - **Emerald bar:** Matches the 30-day lowest price.
   - **Amber bar:** Temporary `special` deal price.
   - **Cyan bar:** `regular` list price change.
4. If signed in as a Customer who has an existing active alert in `price_alerts` for that product (for example, `alex@example.com` on a tracked item from the seeded dataset), a **Your Active Price Alert** banner appears.
5. **Coming Next:** The **Add to Cart** and **Price Alert Editor** buttons are intentionally disabled placeholders until the Cart & Alerts slices are implemented.

---

### 3.4 Admin Inventory & Timed Deals

**Files:** `server/src/routes/products.js` (`adminProductsRouter`), `client/src/pages/AdminProductsPage.jsx`

#### How to Manage Products
1. Sign in as **Store Admin** and click **Admin Inventory** (`/admin/products`). Non-admins are redirected/blocked by `ProtectedRoute` and receive `403 Forbidden` from the API.
2. Check the KPI strip: **Total Products**, **Active Timed Deals**, **Out of Stock (Active)**, and **Active Shopper Price Alerts**.
3. **Create a product:** Click **+ Add Product**, fill in `Title`, `Category`, `Regular Price ($)`, `Stock`, `Rating (0–5)`, optional `Image URL` (auto-generates a placeholder image URL if blank), and `Description`. Saving calls `POST /api/admin/products` and logs an initial `regular` entry in `price_history`.
4. **Edit a product:** Click **Edit** on any row to modify details, stock, rating, or `Visible in public catalog (active)` checkbox. If the base `price` changes, `PUT /api/admin/products/:id` appends a new `regular` entry to `price_history`.
5. **Remove a product:** Click **Remove** and confirm.
   - If the product is referenced in `order_items`, it is **soft-deactivated** (`is_active = 0`) so historical order snapshots stay intact and the product is hidden from the public catalog.
   - Otherwise, it is permanently deleted from `products`.

#### How to Launch or Clear a Timed Special Deal
1. In the Admin table, click **Set Deal** (or **Edit Deal** if a deal is active) on a product row.
2. Review the embedded demand hint showing regular list price, number of active trackers, and their average target price.
3. Enter a **Special Deal Price ($)** (validated server-side as `0 < special_price < regular price`) and a future **Deal Expires At** date/time.
4. Click **Launch Deal** (`PATCH /api/admin/products/:id/deal`). The server saves the UTC timestamp and appends a `special` row to `price_history`.
5. To end a deal early, reopen the modal and click **Clear Active Deal** (sends `{ special_price: null }`).

---

### 3.5 Admin Demand Analytics (Price Tracker Insights)

The Admin inventory table (`GET /api/admin/products`) aggregates active rows from `price_alerts` for every product using SQL `LEFT JOIN` and `GROUP BY`:

- **`active_alert_count`:** Total active shoppers tracking the product (`is_active = 1`).
- **`avg_target_price`:** Mean numeric `target_price` (rounded to 2 decimal places) across active alerts that specified a target price (displays `—` if none).

This gives the Store Admin immediate pricing intelligence right next to the **Set Deal** button—closing the two-sided Smart Price Tracker feedback loop.

---

## 4. Authentication, Roles & Demo Data

> [!WARNING]
> **Demo / Grading Accounts Only.** No hardcoded passwords or JWT secrets are committed to the repository. Set `JWT_SECRET`, `SEED_ADMIN_PASSWORD`, and `SEED_CUSTOMER_PASSWORD` in `server/.env` (see `server/.env.example`). If `SEED_*_PASSWORD` variables are omitted, `npm run seed` generates random one-time passwords and prints them once to stdout; if `JWT_SECRET` is omitted outside production, the server generates an ephemeral per-session secret with a warning (and throws in `NODE_ENV=production`).

### Seeded Demo Accounts

| Role | Name | Email | Password Source | Seeded Activity |
| :--- | :--- | :--- | :--- | :--- |
| **Store Admin** (`admin`) | Store Admin | `admin@desktech.store` | `SEED_ADMIN_PASSWORD` (or generated on seed) | Full inventory & timed-deal access; replies in seeded support thread |
| **Customer** (`customer`) | Alex Rivera | `alex@example.com` | `SEED_CUSTOMER_PASSWORD` (or generated on seed) | Active price alerts, notifications, sample orders & support chat thread |
| **Customer** (`customer`) | Maya Chen | `maya@example.com` | `SEED_CUSTOMER_PASSWORD` (or generated on seed) | Active price alerts contributing to Admin `avg_target_price` demand metrics |
| **Customer** (`customer`) | Jordan Patel | `jordan@example.com` | `SEED_CUSTOMER_PASSWORD` (or generated on seed) | Active price alerts & sample order contributing to Admin demand analytics |

### Role Boundaries & Middleware

- `optionalAuth`: Attaches `req.user` when a valid `Authorization: Bearer <token>` header is present; otherwise continues anonymously (used by `GET /api/products/:id` so Admins can view inactive items and logged-in users see `my_alert`).
- `requireAuth`: Returns `401 Unauthorized` if token is missing, invalid, expired, or references a deleted user.
- `requireAdmin`: Runs after `requireAuth`; returns `403 Forbidden` if `req.user.role !== 'admin'`.
- Public signup (`POST /api/auth/register`) strictly ignores any client-supplied `role` field and always assigns `'customer'`.

### JWT Flow

1. User submits credentials to `POST /api/auth/login` or `POST /api/auth/register`.
2. Server verifies/hashes password using `bcryptjs` and signs a JWT: `jwt.sign({ sub: user.id, role: user.role }, JWT_SECRET, { expiresIn: '7d' })`.
3. Client stores the token in `localStorage` (`dtg_auth_token`) and attaches `Authorization: Bearer <token>` on every API call via `client/src/lib/api.js`.
4. On reload, `AuthContext` calls `GET /api/auth/me`; if the token fails verification, the client clears `localStorage` and resets session state.

---

## 5. Technical Architecture

### Stack Rationale

| Layer | Technology | Why It Was Chosen |
| :--- | :--- | :--- |
| **Frontend** | React 19 (Vite 8), React Router 7, Tailwind CSS v4, Socket.IO Client | Fast HMR, utility-first styling without CSS bloat, lightweight `fetch` + React Context state instead of Redux boilerplate. |
| **Backend** | Node.js (CommonJS), Express 5, Socket.IO Server 4 | Single HTTP process serving both REST API routes and persistent WebSocket connections. |
| **Database** | SQLite via `better-sqlite3` (WAL mode, `foreign_keys = ON`) | Zero Docker/DB-daemon setup for graders; reproducible via `npm run seed`; raw parameterized SQL and atomic `db.transaction()` support. |
| **Auth** | `bcryptjs` + `jsonwebtoken` | Standard password hashing, stateless Bearer auth, role-based middleware guards. |

### Environment Variables (`server/.env`)

Copy `server/.env.example` to `server/.env` if you want custom values:

| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `PORT` | `4000` | Express + Socket.IO server listening port. |
| `CLIENT_ORIGIN` | `http://localhost:5173` | Allowed CORS origin for REST and Socket.IO. |
| `JWT_SECRET` | *(ephemeral random in dev; required in prod)* | Secret key used to sign and verify JWTs. |
| `DB_PATH` | `./data/store.db` | Path to SQLite database file (relative to `server/` or absolute; overridden by tests to use `os.tmpdir()`). |

Vite (`client/vite.config.js`) runs on `http://localhost:5173` and proxies `/api` and `/socket.io` (`ws: true`) to `http://localhost:4000`.

### SQLite Schema Summary (9 Tables)

All tables are created idempotently in `server/src/db/index.js` with `PRAGMA foreign_keys = ON` and `WAL` journal mode:

1. **`users`** — Accounts, hashed passwords, `role IN ('customer', 'admin')`, shipping phone/address.
2. **`products`** — Catalog items, `price`, optional `special_price` + UTC `special_price_ends_at`, `stock`, `rating (0–5)`, `image_url`, soft-delete flag `is_active`.
3. **`price_history`** — Timestamped price audit trail (`price_type IN ('regular', 'special')`) powering 30-day low calculations and timelines.
4. **`price_alerts`** — One row per `(user_id, product_id)` with optional `target_price`, `notify_on_30d_low`, and `last_triggered_price` for deduplication.
5. **`notifications`** — Persistent in-app alerts (`target_price_hit`, `lowest_30d_hit`, `order_update`).
6. **`cart_items`** — DB-persisted cart line items (`UNIQUE (user_id, product_id)`).
7. **`orders`** — Completed orders with shipping info, `payment_ref`, `payment_card_last4` only, and status (`Pending`, `Processing`, `Shipped`, `Delivered`, `Cancelled`).
8. **`order_items`** — Immutable purchase snapshots (`product_title_snapshot`, `unit_price_at_purchase`, `quantity`).
9. **`messages`** — Persistent 1-to-1 Customer ↔ Admin chat messages with optional `product_id` / `order_id` context.

Indexes: `idx_products_category_active`, `idx_price_history_product_date`, `idx_price_alerts_product_active`, `idx_notifications_user_read`, `idx_messages_customer_date`.

### REST API Endpoint Table

| Method | Endpoint | Auth | Status | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Implemented | Server & DB health check returning `status`, `db`, `activeProducts`, `service`, `slice`, `timestamp`. |
| `POST` | `/api/auth/register` | Public | Implemented | Register a new `customer` account (`409` on duplicate email). |
| `POST` | `/api/auth/login` | Public | Implemented | Authenticate user and return `{ token, user }`. |
| `GET` | `/api/auth/me` | Auth | Implemented | Return authenticated user's safe profile fields. |
| `PUT` | `/api/auth/profile` | Auth | Implemented | Update `name`, `phone`, and `default_shipping_address`. |
| `GET` | `/api/products` | Public | Implemented | List active products (`q`, `category`, `minPrice`, `maxPrice`, `minRating`, `sort`) with computed pricing & `categories`. |
| `GET` | `/api/products/:id` | Optional Auth | Implemented | Product detail, 30-day `price_history`, and caller's `my_alert` if logged in. Admins can inspect inactive items. |
| `GET` | `/api/admin/products` | Admin | Implemented | All products (incl. inactive) enriched with `active_alert_count` and `avg_target_price`. |
| `POST` | `/api/admin/products` | Admin | Implemented | Create product and log initial `regular` entry in `price_history`. |
| `PUT` | `/api/admin/products/:id` | Admin | Implemented | Update product fields/stock; appends `price_history` row when base `price` changes. |
| `PATCH` | `/api/admin/products/:id/deal` | Admin | Implemented | Set or clear (`special_price: null`) a timed deal; validates price `< regular` and future timestamp; logs `special` history row. |
| `DELETE` | `/api/admin/products/:id` | Admin | Implemented | Soft-deactivates (`is_active = 0`) if referenced by `order_items`, otherwise hard-deletes. |
| `GET/POST/DELETE` | `/api/alerts/*` | Customer | Planned | Customer price alert CRUD (`GET /me`, `POST /`, `DELETE /:id`). |
| `GET/PATCH` | `/api/notifications/*` | Auth | Planned | Persistent notification inbox and mark-read endpoints. |
| `GET/POST/PATCH/DELETE` | `/api/cart/*` | Customer | Planned | DB-persisted cart with live pricing recalculation. |
| `POST/GET` | `/api/orders/*` | Customer / Owner / Admin | Planned | Atomic simulated checkout (`402` declined card `0002`, `409` stock/price mismatch) & order history. |
| `GET/PATCH` | `/api/admin/orders/*` | Admin | Planned | Admin order list & status transitions (cancel restores stock atomically). |
| `GET/POST/PATCH` | `/api/messages/*` | Auth / Admin | Planned | Persistent chat thread history, REST fallback send, and mark-read. |

### Socket.IO Event Contract

- **Current State (Slice 3):** Socket.IO server is attached to the Express HTTP server (`server/src/index.js`) and emits `server:ready` (`{ status: 'connected' }`) on connect. Vite proxies `/socket.io` with `ws: true`.
- **Planned V1 Contract (per `SPEC.md`):** Handshake authenticates via `auth: { token: "<JWT>" }`, joining `user:<userId>` (and `admin:inbox` for Admins):
  - `chat:send` (Client → Server): `{ customerId?, body, productId?, orderId? }`
  - `chat:message` (Server → Client): Persisted message record broadcast to `user:<customerId>` and `admin:inbox`.
  - `chat:mark_read` (Client → Server): `{ customerId }`
  - `alert:price_drop` (Server → Client): `{ notificationId, productId, productTitle, newPrice, previous30dLow, type, message, createdAt }`

---

## 6. Product Data Scraping & Google Drive Image Hosting

### Catalog Collection Pipeline

1. **Collection Script (`server/scripts/scrape-products.js`):** Fetches realistic Desk & Tech Gear records from legitimately accessible public sources while respecting rate limits and avoiding any anti-bot or CAPTCHA gates.
2. **Dataset (`server/data/scraped_products.json`):** Contains **48 real products** (6 each across 8 categories):
   - `Keyboards` (6) · `Mice` (6) · `Monitors` (6) · `Audio` (6)
   - `Lighting` (6) · `Ergonomics/Stands` (6) · `Chargers/Hubs` (6) · `Accessories` (6)
   - Each record stores `slug`, `title`, `description`, `category`, `price`, `stock`, `rating`, `image_url`, `source_url`, and `source_vendor`.
3. **Google Drive Image Hosting:**
   - **Drive Folder:** `"Meow Mart Product Images"` (Folder ID: `1p-gQFfeQ_S4hpXwu8IjX-Q48F4BjCsLG`)
   - **Upload Script:** `server/scripts/upload-to-drive.ps1` (records each mapping in `server/data/drive_images.json` as `slug` → `driveFileId`, `viewUrl`, `directUrl`).
   - **Permission Status:** All **48/48 product images** are uploaded (`failed=0`, UTF-8 without BOM verified, temp images cleaned up). Per user decision, the Drive folder remains **private for now** — verified source CDN URLs stay active by default in the storefront.
   - **`USE_DRIVE_IMAGES` Flag:** `server/src/db/seed.js` uses verified source CDN URLs by default so the storefront renders with zero broken images. Setting `USE_DRIVE_IMAGES=true` switches seeding to Drive `directUrl` entries from `server/data/drive_images.json` (with graceful fallback to source CDN or placeholder URLs).

### Seeded Database Row Counts (`npm --prefix server run seed -- --reset`)

| Table / Metric | Seeded Count | Notes |
| :--- | :---: | :--- |
| `users` | 4 | 1 Admin + 3 Customers (`alex`, `maya`, `jordan`) |
| `products` | 48 | Across 8 categories; **8 active timed deals**, **3 out-of-stock** |
| `price_history` | 197 | 3–5 entries per product spanning the past 30 days |
| `price_alerts` | 17 | Populates Admin `active_alert_count` and `avg_target_price` |
| `notifications` | 5 | Sample price-drop and deal alerts |
| `orders` | 3 | Historical sample orders |
| `order_items` | 5 | Snapshotted line items |
| `messages` | 4 | Sample Customer ↔ Admin support chat thread |

Both `npm run seed` (idempotent) and `npm --prefix server run seed -- --reset` (clean wipe + re-seed) preserve these counts deterministically, and `server/src/db/seed.js` falls back to 10 built-in products if `scraped_products.json` is missing.

---

## 7. Automated Testing & GitHub Workflow

### Automated Test Suite (22/22 Passing)

Automated tests live under `server/tests/` and use Node's built-in `node:test` and `node:assert/strict` modules (zero extra dependencies). The shared helper (`server/tests/helpers/test-env.js`) spawns `server/src/index.js` as a child process on an ephemeral free `PORT` with an isolated temporary SQLite database (`DB_PATH` in `os.tmpdir()`), cleaning up afterward so `server/data/store.db` is never touched.

| Suite File | Tests | What It Covers |
| :--- | :---: | :--- |
| `server/tests/auth.test.js` | 8 | Health/DB check, registration (no `password_hash` leak, bcrypt stored), validation, case-insensitive duplicate email `409`, role-escalation prevention (`role: 'admin'` forced to `'customer'`), invalid login `401`/`400`, valid login + `/api/auth/me` + missing/bad JWT `401`, `PUT /api/auth/profile` persistence & clearing. |
| `server/tests/products.test.js` | 7 | Active-only catalog, search `q` (title + description), category filter, effective `minPrice`/`maxPrice` (active vs. expired deals), `minRating`, sorting (`price_asc`/`price_desc`/`rating_desc`), detail computed fields (`deal_active`, `effective_price`, `lowest_price_30d`, `is_lowest_30d`, `>30d` history excluded), `my_alert` auth scoping, `400` invalid IDs / `404` missing or inactive (admin sees inactive). |
| `server/tests/admin-products.test.js` | 6 | Admin RBAC (`401` unauth, `403` customer on all admin routes), `POST` validation + initial `price_history`, demand metrics (`active_alert_count`, `avg_target_price` ignoring nulls/inactive), `PUT` logs `price_history` only on base price change, `PATCH /:id/deal` validation (`0 < special_price < regular`, future expiry) + set/clear + `'special'` history log, `DELETE` hard-deletes unreferenced item and soft-deactivates ordered item. |
| `server/tests/seed.test.js` | 1 | All 9 tables exist, FK integrity, bcrypt/product/history/order invariants, double-run idempotency, and `--reset` restoring baseline state after mutations. |

Run tests with:

```bash
# From project root (node --test server/tests/*.test.js)
npm test

# Or from server package (node --test tests/*.test.js)
npm --prefix server test
```

Latest verified run (Node `v26.5.0`): **22/22 passed across 4 suites** (~3.16s).

### UI Theme & Architecture (Slice 3 Redesign)

Approved from Stitch Option 2 (**Obsidian & Electric Lime — Hardware Lab Bento Mosaic**):
- **Palette:** `#0E0F12` Obsidian canvas, `#16181D` Graphite cards, `#262A33` crisp borders, `#F5F5F4` Bone White ink, `#B6F500` Electric Lime focused accents.
- **Key UX Additions:** Global `⌘K` / `Ctrl+K` command search modal (`client/src/components/CommandSearch.jsx`), live 30d-lows ticker strip, asymmetric bento hero mosaic + wide feature strip + 4-column catalog grid, SVG 30-day step/area price chart, split editorial Auth page, and searchable 48-product Admin Inventory table.

### Git & GitHub Workflow

- **Repository:** `https://github.com/NurTamim331/meow-mart.git` (remote `origin`, branch `main`; Slice 1–3 baseline ready to push once live QA passes).
- **`.gitignore` protections:** Excludes `node_modules/`, `dist/`, `.env`, `*.db*`, logs, and temporary scraped image directories (`.tmp-images/`, `.tmp_images/`, `tmp_images/`, `temp_images/`, `tmp-images/`, `temp-images/`, `server/data/images/`, `server/data/tmp_images/`, `server/data/scraped_images/`).

Recommended feature-push checklist:
1. Implement a slice or feature on a clean working tree.
2. Run database seeding check if schema/seed changed: `npm --prefix server run seed -- --reset`.
3. Run automated tests: `npm test`.
4. Verify frontend production build: `npm run build`.
5. Review `git status` to ensure no secrets, local DBs, or temp files are staged.
6. Commit with a clear slice/feature message and push to `origin main`.

---

## 8. Windows Environment Notes & Troubleshooting

### Windows `&`-in-Path Workaround

The course workspace folder contains an ampersand (`AI & Prompt Literacy`). On Windows `cmd.exe`, running npm binary shims inside `node_modules/.bin/` (such as `vite` or `concurrently`) can fail because `cmd.exe` interprets `&` as a command separator.

To ensure scripts run reliably across shells:
- **Root `package.json`** invokes `concurrently` directly via Node:
  ```json
  "dev": "node node_modules/concurrently/dist/bin/index.js -n SERVER,CLIENT -c cyan,magenta \"npm --prefix server run dev\" \"npm --prefix client run dev\""
  ```
- **Client `client/package.json`** invokes Vite directly via Node:
  ```json
  "dev": "node node_modules/vite/bin/vite.js",
  "build": "node node_modules/vite/bin/vite.js build",
  "preview": "node node_modules/vite/bin/vite.js preview"
  ```

### Common Issues

- **Port already in use (`4000` or `5173`):** Stop the previous dev server or set `PORT` in `server/.env`.
- **Resetting demo data cleanly:** Run `npm --prefix server run seed -- --reset` to wipe and re-seed all 9 SQLite tables.
- **Native module note (`better-sqlite3`):** If switching Node major versions, run `npm --prefix server rebuild better-sqlite3`.
