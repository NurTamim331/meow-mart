# Meow Mart — Desk & Tech Gear E-Commerce Platform

A full-stack Desk & Tech Gear e-commerce storefront featuring transparent **30-day price history tracking**, **timed special deals**, and **two-sided price-demand analytics** — built for **GED 1005 (AI & Prompt Literacy)**.

---

## Headline Feature: Two-Sided Smart Price Tracker & Timed Special Deals

Most stores only show a sale price. Meow Mart connects **shoppers** and the **Store Admin** around real price data:

- **For Shoppers (Buyer Side):** Every product displays its live **`effective_price`**, a **30-Day Lowest Price** badge whenever today's price hits or beats the 30-day floor, active timed-deal countdown timers, and a full **30-day price history timeline** backed by SQLite. *(Target-price & 30-day-low alert creation + real-time push notifications are planned next.)*
- **For the Store Admin (Seller Side):** The Admin inventory table surfaces live buyer demand per product—**`active_alert_count`** (how many shoppers are watching) and **`avg_target_price`** (the average price shoppers want to pay)—and lets the Admin launch or clear **limited-time special deals** right from the same screen.

---

## Features & Status

A clear breakdown of all **Functional Requirements** plus our **Headline Feature**:

| Feature | Status | Details |
| :--- | :--- | :--- |
| **User Accounts** | ✅ Completed | Register (`customer` role), log in with JWT, session persistence, and edit user profiles (`name`, `phone`, `default_shipping_address`) with `customer` and `admin` role guards. |
| **Product Catalog** | ✅ Completed | Browse 48 active products across 8 categories; live keyword search (`⌘K`/`Ctrl+K` quick-search palette), filter by category, effective price range, and rating; sort options & Out of Stock badges. |
| **Product Management** | ✅ Completed | Store Admin dashboard to add, edit, or remove products (soft-deactivates items referenced by past orders), manage stock, and view inventory KPIs. |
| **Smart Price Tracker & Timed Special Deals** *(Headline Feature)* | 🟡 Partial | **Done:** Dynamic `effective_price`, **30-Day Lowest Price** badges, 30-day SVG price-history chart & timeline, Admin demand metrics (`active_alert_count`, `avg_target_price`), and Admin launch/clear timed deals.<br>**To Do:** Customer target-price/30d-low alert creation & deletion (`My Price Alerts` page), automatic alert evaluation with deduplication, and real-time `alert:price_drop` notifications. |
| **Shopping Cart** | ⏳ Planned | DB schema (`cart_items`) is ready; API routes & UI for adding/removing items, updating quantities (stock-validated), and viewing live subtotal/total are yet to be built. |
| **Checkout & Payment** | ⏳ Planned | DB schema (`orders`, `order_items`) is ready; shipping form, simulated payment gateway (declined card `0002` → `402`), and atomic stock/`expectedTotal` transaction guard (`409`) are yet to be built. |
| **Order Tracking** | ⏳ Planned | Sample order seed data exists; Customer order history (`Pending`, `Processing`, `Shipped`, `Delivered`, `Cancelled`) and Admin order status management (with atomic stock restore on cancel) are yet to be built. |
| **Messaging Service** | ⏳ Planned | DB schema (`messages`), sample thread, and Socket.IO transport/Vite proxy are wired; JWT socket auth, real-time 1-to-1 Customer ↔ Admin chat rooms, REST fallback, and chat UI are yet to be built. |

---

## Tech Stack

| Layer | Stack |
| :--- | :--- |
| **Frontend** | React 19, Vite 8, React Router 7, Tailwind CSS v4, Socket.IO Client |
| **Backend** | Node.js, Express 5, Socket.IO Server 4 |
| **Database** | SQLite via `better-sqlite3` (raw parameterized SQL, WAL mode, zero external DB setup) |
| **Auth** | `bcryptjs` password hashing + `jsonwebtoken` (JWT Bearer auth, `customer` & `admin` roles) |
| **Testing** | Node.js built-in `node:test` + `node:assert/strict` (22/22 tests passing across 4 suites) |

---

## Prerequisites

- **Node.js** 18+ (tested on Node v26)
- **npm** 9+
- No Docker, external database server, or third-party API keys required.

---

## Quick Start

```bash
# 1. Install dependencies (root, server, and client)
npm run install:all

# 2. Seed the SQLite database (48 products, 8 categories, 197 price_history rows; idempotent)
npm run seed

#    Optional: wipe & re-seed fresh demo data (Drive folder kept private; source CDN URLs active by default)
npm --prefix server run seed -- --reset

# 3. Start backend (http://localhost:4000) & frontend (http://localhost:5173)
npm run dev

# 4. Run automated tests (22 tests across 4 suites, isolated temp SQLite DB)
npm test

# 5. Build the React frontend for production
npm run build
```

> **Windows Tip:** Scripts invoke `vite` and `concurrently` directly via `node` so project paths containing `&` (e.g., `AI & Prompt Literacy`) run cleanly without shell-escaping errors.

---

## Demo Accounts

> *For local development, demos, and grading only — no hardcoded passwords or JWT secrets are committed to this repository.*

Set `SEED_ADMIN_PASSWORD` and `SEED_CUSTOMER_PASSWORD` in `server/.env` (see `server/.env.example`) before running `npm run seed`. If left blank, `npm run seed` generates random one-time passwords and prints them once in your terminal. To enable 1-click password fill on `/login`, mirror them in `client/.env` (`VITE_DEMO_ADMIN_PASSWORD`, `VITE_DEMO_CUSTOMER_PASSWORD`; see `client/.env.example`).

| Role | Email | Password Source | Access |
| :--- | :--- | :--- | :--- |
| **Store Admin** | `admin@desktech.store` | `SEED_ADMIN_PASSWORD` (or generated on seed) | Full inventory CRUD, timed deals, price-demand analytics |
| **Customer** | `alex@example.com` | `SEED_CUSTOMER_PASSWORD` (or generated on seed) | Profile, catalog, seeded price alerts, notifications, sample orders & chat |
| **Customer** | `maya@example.com` | `SEED_CUSTOMER_PASSWORD` (or generated on seed) | Profile, catalog, seeded price alerts |
| **Customer** | `jordan@example.com` | `SEED_CUSTOMER_PASSWORD` (or generated on seed) | Profile, catalog, seeded price alerts & sample order |

Quick-fill buttons for both Store Admin and Demo Customer are available right on the `/login` page (reads optional `client/.env` values).

---

## Current Slice Status & Roadmap

Built with a vertical-slice workflow (**Slice 1: Skeleton → Slice 2: Data & Auth / Core API → Slice 3: Connected UI**):

- [x] **Slice 1 — Skeleton:** Full client/server monorepo, Tailwind CSS v4, Vite proxy, Socket.IO bootstrap
- [x] **Slice 2 — Data & Auth / Core Model:** All 9 SQLite tables, idempotent `seed.js`, JWT Auth API, Public/Admin Products API, 30-day low & demand metrics
- [x] **Slice 3 — Core UI (Obsidian & Electric Lime Redesign):** Stitch-approved Hardware Lab Bento UI across Catalog (live 30d-lows ticker, asymmetric bento mosaic, `⌘K` command search palette, category chips & filters), Product Detail (telemetry strip + electric-lime SVG 30-day price chart), split Sign In / Join Lab page, Profile page, and Admin Lab Inventory & Demand console
- [x] **Catalog Data Pipeline:** 48 real Desk & Tech Gear products scraped across 8 categories (`server/data/scraped_products.json`), seeded with 8 active timed deals, 3 out-of-stock items, 197 30-day `price_history` rows, and 17 `price_alerts`; **48/48** images uploaded to Google Drive folder `"Meow Mart Product Images"` (`1p-gQFfeQ_S4hpXwu8IjX-Q48F4BjCsLG`, kept **private for now** — verified source CDN URLs active by default)
- [x] **Automated Tests & Git Setup:** 22/22 `node:test` tests passing across 4 suites (isolated temp DB); `npm run build` passing; Git branch `main` configured with remote `origin` = `https://github.com/NurTamim331/meow-mart.git`
- [ ] **Next Feature:** Customer Price Alert editor & My Price Alerts page + automatic alert triggers on price drops/deals
- [ ] **Next Feature:** DB-persisted Shopping Cart, Atomic Simulated Checkout (`402` declined card `0002`, `409` expiry/stock guard) & Order Tracking
- [ ] **Next Feature:** Real-Time 1-to-1 Support Chat & persistent Notification Bell Inbox (Socket.IO)

---

## Repository Structure

```text
.
├── client/                  # React + Vite + Tailwind CSS v4 frontend
│   ├── src/components/      # Navbar, CommandSearch (⌘K), ProtectedRoute
│   ├── src/context/         # AuthContext (JWT session state)
│   ├── src/lib/             # api.js (Bearer fetch wrapper), pricing.js (UTC/countdown helpers)
│   └── src/pages/           # Catalog, ProductDetail, Auth, Profile, AdminProducts
├── server/                  # Express + Socket.IO + better-sqlite3 backend
│   ├── data/                # scraped_products.json (48 items), drive_images.json
│   ├── scripts/             # scrape-products.js, upload-to-drive.ps1
│   ├── tests/               # 4 node:test suites (auth, products, admin-products, seed)
│   ├── src/db/              # index.js (9-table schema), seed.js (idempotent demo data)
│   ├── src/middleware/      # auth.js (optionalAuth, requireAuth, requireAdmin)
│   ├── src/routes/          # auth.js, products.js (public & admin routers)
│   ├── src/config.js        # PORT, CLIENT_ORIGIN, JWT_SECRET, DB_PATH
│   └── src/index.js         # HTTP + Socket.IO server entry point
├── SPEC.md                  # V1 product spec, SQLite schema, REST & Socket.IO contracts
├── DOCUMENTATION.md         # Full technical docs, feature walkthroughs & setup guide
├── prompts.md               # Chronological AI prompt log for GED 1005
└── package.json             # Root scripts (install:all, dev, seed, test, build)
```

---

## Documentation Links

- **[`DOCUMENTATION.md`](./DOCUMENTATION.md)** — Complete project overview, step-by-step feature guides, auth & security notes, API reference, scraping/Drive pipeline notes, and troubleshooting
- **[`SPEC.md`](./SPEC.md)** — Exact V1 user stories, acceptance criteria, database schema, and REST/Socket.IO contracts
- **[`prompts.md`](./prompts.md)** — Full chronological log of prompts used to plan and build the project
