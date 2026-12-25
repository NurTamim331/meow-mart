# SPEC.md — Desk & Tech Gear E-Commerce Platform (V1)

## 1. Goal

Build a lean, single-merchant Desk & Tech Gear full-stack e-commerce web application (`Customer` and `Store Admin` roles) supporting essential shopping workflows, real-time buyer-to-support messaging, and a two-sided Smart Price Tracker & Timed Deals system that alerts shoppers on target/30-day-low prices while surfacing buyer price-demand analytics to the Admin.

---

## 2. Lean Tech Stack

| Layer | Choice | Rationale |
| :--- | :--- | :--- |
| **Frontend** | React (Vite, JavaScript), React Router, Tailwind CSS, Socket.IO Client | Fast HMR, utility-first styling without separate CSS bloat, native `fetch` + React Context (no Redux or heavy state boilerplate). |
| **Backend & Real-Time** | Node.js, Express, Socket.IO Server | Single HTTP process serving both REST API routes and persistent WebSocket rooms for 1-to-1 support chat and instant price-drop alerts. |
| **Database** | SQLite via `better-sqlite3` (raw parameterized SQL) | Zero DB-daemon/Docker setup friction for GitHub grading; reproducible via `npm run seed`; clean relational queries (`AVG`, `MIN`) and atomic `db.transaction()` checkout without ORM overhead. |
| **Auth & Security** | `bcryptjs` + `jsonwebtoken` (JWT Bearer auth) | Industry-standard password hashing, role-guarded REST middleware (`customer`, `admin`), and JWT-authenticated Socket.IO handshakes. |

---

## 3. V1 Features (User Stories & Acceptance Criteria)

### Feature 1: User Accounts & Role-Based Profiles (`Customer` & `Admin`)

- **User Story 1.1:** *As a guest, I want to register a new Customer account so I can save my cart, set price alerts, place orders, and chat with support.*
  - Public registration (`POST /api/auth/register`) always assigns the `customer` role (ignores any client-supplied role field).
  - Passwords are stored hashed with `bcryptjs` and never returned in API responses.
  - Duplicate emails return `409 Conflict` with a clear validation message.
- **User Story 1.2:** *As a registered Customer or pre-seeded Store Admin, I want to log in and manage my profile details.*
  - `npm run seed` provisions a pre-seeded `admin` account and a demo `customer` account (credentials documented in `README.md`).
  - `POST /api/auth/login` verifies credentials and returns a signed JWT plus safe user fields.
  - `GET /api/auth/me` validates the active session on reload.
  - `PUT /api/auth/profile` lets authenticated users update `name`, `phone`, and `default_shipping_address`.

### Feature 2: Product Catalog Search/Filtering & Admin Inventory Management

- **User Story 2.1:** *As a shopper, I want to browse, search, and filter products by category, effective price, and rating so I can quickly find gear that fits my needs.*
  - Public `GET /api/products` supports keyword search (`title` and `description`), `category`, effective `minPrice`/`maxPrice`, `minRating`, and sorting, loading in `< 2s`.
  - Only active products (`is_active = 1`) appear in the public catalog.
  - The server dynamically computes `effective_price`: `special_price` when `special_price IS NOT NULL AND special_price_ends_at > CURRENT_TIMESTAMP`, otherwise base `price`.
  - Items with `stock === 0` show an **Out of Stock** badge and disable "Add to Cart".
- **User Story 2.2:** *As a Store Admin, I want to add, edit, and remove products and update stock so the catalog stays accurate.*
  - All product mutation endpoints require `admin` role (`403 Forbidden` for `customer`, `401 Unauthorized` for unauthenticated requests).
  - Creating a product or updating its base `price` or `special_price` appends a timestamped row to `price_history`.
  - Deleting a product referenced by existing `order_items` soft-deactivates it (`is_active = 0`) so historical order records remain intact; unreferenced products may be deleted or soft-deactivated.

### Feature 3: Headline Feature — Two-Sided Smart Price Tracker & Timed Special Deals

- **User Story 3.1:** *As a shopper, I want to see a product's 30-day lowest price and recent price history so I know whether the current price is a good deal.*
  - Product detail responses compute `lowest_price_30d` from the last 30 days of `price_history` combined with current `effective_price`.
  - UI renders a **30-Day Lowest Price** badge whenever `effective_price <= lowest_price_30d` and shows a 30-day price change timeline.
  - Active timed special deals display both original `price` (strikethrough), `special_price`, and a live expiry countdown/timestamp.
- **User Story 3.2:** *As a logged-in Customer, I want to set a target-price reminder and/or a 30-day-low alert on any product.*
  - `POST /api/alerts` upserts one alert per `(user_id, product_id)` with optional `target_price` (validated as `0 < target_price < effective_price`) and/or `notify_on_30d_low` flag.
  - Customers can view and delete tracked alerts on a **My Price Alerts** page (`GET /api/alerts/me`, `DELETE /api/alerts/:id`).
- **User Story 3.3:** *As a Store Admin, I want to see how many shoppers are tracking each product and their average target price, then launch timed special deals to convert that demand.*
  - Admin inventory table (`GET /api/admin/products`) returns `active_alert_count` and `avg_target_price` (`AVG(target_price)` across active alerts with a numeric target) per product.
  - Admin can launch or clear a timed special deal (`PATCH /api/admin/products/:id/deal`) validating `0 < special_price < price` and a future `special_price_ends_at` timestamp.
  - Whenever Admin lowers base `price` or launches a timed deal, the server appends to `price_history`, evaluates all active alerts for that product (`effective_price <= target_price` OR `notify_on_30d_low = 1 AND effective_price <= previous_30d_low`), skips alerts where `last_triggered_price === effective_price` (deduplication), inserts persistent `notifications`, updates `last_triggered_price`, and emits real-time Socket.IO `alert:price_drop` events to affected online customers.

### Feature 4: DB-Persisted Shopping Cart, Atomic Simulated Checkout & Order Tracking

- **User Story 4.1:** *As a logged-in Customer, I want my shopping cart persisted in the database so my items and live prices stay accurate across reloads.*
  - Cart endpoints require login (`customer` role); guests clicking "Add to Cart" are prompted to sign in.
  - Adding/updating items enforces `1 <= quantity <= product.stock` and `product.is_active = 1`.
  - `GET /api/cart` returns items enriched with live `effective_price`, `deal_active`, `special_price_ends_at`, and recalculated `subtotal`.
- **User Story 4.2:** *As a Customer, I want to complete checkout with shipping info and a simulated payment gateway that protects against overselling and expired deals.*
  - Checkout collects `shipping_name`, `shipping_address`, `shipping_phone`, simulated card details (last 4 digits stored only; card ending `0002` deterministically simulates a declined payment returning `402 Payment Required` with zero stock/cart mutations; valid cards generate a `payment_ref`), and `expectedTotal`.
  - Inside a single SQLite `db.transaction()`, the server re-reads live `products` rows, verifies `is_active = 1` and `stock >= quantity` for every cart item, recalculates total from live `effective_price`, rejects with `409 Conflict` if stock is insufficient or `expectedTotal` differs due to an expired deal or price change, inserts `orders` + `order_items` (snapshotting `product_title_snapshot` and `unit_price_at_purchase`), decrements `products.stock`, and clears `cart_items`.
- **User Story 4.3:** *As a Customer, I want to track my past orders and delivery status, and as an Admin, I want to update fulfillment status.*
  - Customers view their own orders (`GET /api/orders/me`, `GET /api/orders/:id`) with statuses: `Pending`, `Processing`, `Shipped`, `Delivered`, `Cancelled`.
  - Admin views all orders (`GET /api/admin/orders`) and updates status (`PATCH /api/admin/orders/:id/status`).
  - Transitioning an undelivered order (`Pending`, `Processing`, `Shipped`) to `Cancelled` atomically restores `order_items.quantity` back to `products.stock` inside a transaction.

### Feature 5: Real-Time Support Messaging & In-App Alert Notifications (Socket.IO)

- **User Story 5.1:** *As a Customer, I want to chat in real time with Store Support about a product or order, and as an Admin, I want a live support inbox.*
  - Socket.IO authenticates connections via JWT in the handshake and joins `user:<userId>` (plus `admin:inbox` for `admin`).
  - Messages are persisted in SQLite `messages` with `customer_id` (thread owner), `sender_id`, `sender_role`, `body`, optional `product_id` / `order_id` context references, and `is_read`.
  - Customers view/send messages on their single 1-to-1 thread; Admin views a list of customer threads with unread counts and replies in real time (`chat:send` → `chat:message`).
  - Opening a thread emits/calls mark-read to clear unread indicators (`chat:mark_read` / `PATCH /api/messages/:customerId/read`).
- **User Story 5.2:** *As a Customer, I want instant in-app price-drop notifications with a persistent unread inbox so I never miss a tracked deal even if I was offline.*
  - Header displays an unread notification bell badge backed by `notifications` (`GET /api/notifications/me`).
  - When online, `alert:price_drop` increments the badge and displays a toast linking directly to `/products/:id`.
  - Users can mark individual notifications or all notifications as read (`PATCH /api/notifications/:id/read`, `PATCH /api/notifications/read-all`).

---

## 4. Explicit Exclusions (Later / Out of Scope for V1)

- No OAuth / social login, 2FA, or email-based password reset flows.
- No external email or SMS notification services (SMTP, SendGrid, Resend, Twilio) — all alerts and chat are in-app real-time.
- No customer-authored text reviews or star-rating submission/moderation (catalog rating filter uses seeded/Admin-set `rating` values `0.0–5.0`).
- No dedicated BI / charting admin dashboard (Admin uses lean tabs for **Inventory & Timed Deals**, **Orders**, and **Support Chat**).
- No multi-vendor seller onboarding, seller storefronts, or split payouts (single Store Admin model).
- No cloud/binary image uploads or S3 buckets (products use image URLs).
- No external Stripe/PayPal API keys, promo/coupon codes, loyalty points, or automated refund processing.
- No in-store exploration mini-game (evaluated during discovery and deferred in favor of the two-sided Smart Price Tracker).

---

## 5. Data Schema & API Contract

### 5.1 Core SQLite Tables (`PRAGMA foreign_keys = ON`)

1. **`users`**
   - `id` INTEGER PRIMARY KEY AUTOINCREMENT
   - `name` TEXT NOT NULL
   - `email` TEXT NOT NULL UNIQUE
   - `password_hash` TEXT NOT NULL
   - `role` TEXT NOT NULL DEFAULT `'customer'` CHECK (`role IN ('customer', 'admin')`)
   - `phone` TEXT
   - `default_shipping_address` TEXT
   - `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP

2. **`products`**
   - `id` INTEGER PRIMARY KEY AUTOINCREMENT
   - `title` TEXT NOT NULL
   - `description` TEXT NOT NULL
   - `category` TEXT NOT NULL
   - `price` REAL NOT NULL CHECK (`price > 0`)
   - `special_price` REAL CHECK (`special_price IS NULL OR special_price > 0`)
   - `special_price_ends_at` DATETIME
   - `stock` INTEGER NOT NULL DEFAULT 0 CHECK (`stock >= 0`)
   - `rating` REAL NOT NULL DEFAULT 0 CHECK (`rating >= 0 AND rating <= 5`)
   - `image_url` TEXT NOT NULL
   - `is_active` INTEGER NOT NULL DEFAULT 1 CHECK (`is_active IN (0, 1)`)
   - `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
   - `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP

3. **`price_history`**
   - `id` INTEGER PRIMARY KEY AUTOINCREMENT
   - `product_id` INTEGER NOT NULL REFERENCES `products(id)` ON DELETE CASCADE
   - `recorded_price` REAL NOT NULL CHECK (`recorded_price > 0`)
   - `price_type` TEXT NOT NULL CHECK (`price_type IN ('regular', 'special')`)
   - `recorded_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP

4. **`price_alerts`**
   - `id` INTEGER PRIMARY KEY AUTOINCREMENT
   - `user_id` INTEGER NOT NULL REFERENCES `users(id)` ON DELETE CASCADE
   - `product_id` INTEGER NOT NULL REFERENCES `products(id)` ON DELETE CASCADE
   - `target_price` REAL CHECK (`target_price IS NULL OR target_price > 0`)
   - `notify_on_30d_low` INTEGER NOT NULL DEFAULT 0 CHECK (`notify_on_30d_low IN (0, 1)`)
   - `last_triggered_price` REAL
   - `is_active` INTEGER NOT NULL DEFAULT 1 CHECK (`is_active IN (0, 1)`)
   - `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
   - `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
   - UNIQUE (`user_id`, `product_id`)

5. **`notifications`**
   - `id` INTEGER PRIMARY KEY AUTOINCREMENT
   - `user_id` INTEGER NOT NULL REFERENCES `users(id)` ON DELETE CASCADE
   - `product_id` INTEGER REFERENCES `products(id)` ON DELETE SET NULL
   - `type` TEXT NOT NULL CHECK (`type IN ('target_price_hit', 'lowest_30d_hit', 'order_update')`)
   - `title` TEXT NOT NULL
   - `message` TEXT NOT NULL
   - `is_read` INTEGER NOT NULL DEFAULT 0 CHECK (`is_read IN (0, 1)`)
   - `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP

6. **`cart_items`**
   - `id` INTEGER PRIMARY KEY AUTOINCREMENT
   - `user_id` INTEGER NOT NULL REFERENCES `users(id)` ON DELETE CASCADE
   - `product_id` INTEGER NOT NULL REFERENCES `products(id)` ON DELETE CASCADE
   - `quantity` INTEGER NOT NULL CHECK (`quantity >= 1`)
   - `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
   - `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
   - UNIQUE (`user_id`, `product_id`)

7. **`orders`**
   - `id` INTEGER PRIMARY KEY AUTOINCREMENT
   - `user_id` INTEGER NOT NULL REFERENCES `users(id)` ON DELETE RESTRICT
   - `total_amount` REAL NOT NULL CHECK (`total_amount >= 0`)
   - `status` TEXT NOT NULL DEFAULT `'Pending'` CHECK (`status IN ('Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled')`)
   - `shipping_name` TEXT NOT NULL
   - `shipping_address` TEXT NOT NULL
   - `shipping_phone` TEXT NOT NULL
   - `payment_ref` TEXT NOT NULL
   - `payment_card_last4` TEXT NOT NULL
   - `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
   - `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP

8. **`order_items`**
   - `id` INTEGER PRIMARY KEY AUTOINCREMENT
   - `order_id` INTEGER NOT NULL REFERENCES `orders(id)` ON DELETE CASCADE
   - `product_id` INTEGER REFERENCES `products(id)` ON DELETE SET NULL
   - `product_title_snapshot` TEXT NOT NULL
   - `unit_price_at_purchase` REAL NOT NULL CHECK (`unit_price_at_purchase >= 0`)
   - `quantity` INTEGER NOT NULL CHECK (`quantity >= 1`)

9. **`messages`**
   - `id` INTEGER PRIMARY KEY AUTOINCREMENT
   - `customer_id` INTEGER NOT NULL REFERENCES `users(id)` ON DELETE CASCADE
   - `sender_id` INTEGER NOT NULL REFERENCES `users(id)` ON DELETE CASCADE
   - `sender_role` TEXT NOT NULL CHECK (`sender_role IN ('customer', 'admin')`)
   - `body` TEXT NOT NULL
   - `product_id` INTEGER REFERENCES `products(id)` ON DELETE SET NULL
   - `order_id` INTEGER REFERENCES `orders(id)` ON DELETE SET NULL
   - `is_read` INTEGER NOT NULL DEFAULT 0 CHECK (`is_read IN (0, 1)`)
   - `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP

### 5.2 REST API Endpoints

| Method | Endpoint | Auth | Purpose |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Create `customer` account (`409` on duplicate email). |
| `POST` | `/api/auth/login` | Public | Authenticate user and return `{ token, user }`. |
| `GET` | `/api/auth/me` | Auth | Return current authenticated user profile. |
| `PUT` | `/api/auth/profile` | Auth | Update `name`, `phone`, and `default_shipping_address`. |
| `GET` | `/api/products` | Public | List active products with `q`, `category`, `minPrice`, `maxPrice`, `minRating`, `sort`; includes `effective_price`, `deal_active`, `lowest_price_30d`. |
| `GET` | `/api/products/:id` | Public | Product details plus 30-day `price_history`, `lowest_price_30d`, and caller's active alert if logged in. |
| `GET` | `/api/admin/products` | Admin | All products (including inactive) enriched with `active_alert_count` and `avg_target_price`. |
| `POST` | `/api/admin/products` | Admin | Create product and log initial `price_history` entry. |
| `PUT` | `/api/admin/products/:id` | Admin | Update product fields/stock; if base `price` changes, log `price_history` and evaluate alerts. |
| `PATCH` | `/api/admin/products/:id/deal` | Admin | Set or clear timed `special_price` + `special_price_ends_at`; log `price_history` and evaluate alerts. |
| `DELETE` | `/api/admin/products/:id` | Admin | Soft-deactivate product (`is_active = 0`) if referenced by orders, otherwise delete. |
| `GET` | `/api/alerts/me` | Customer | List caller's active price alerts joined with live product pricing & `lowest_price_30d`. |
| `POST` | `/api/alerts` | Customer | Upsert alert (`product_id`, `target_price`, `notify_on_30d_low`). |
| `DELETE` | `/api/alerts/:id` | Customer | Delete caller's price alert. |
| `GET` | `/api/notifications/me` | Auth | List caller's notifications and `unreadCount`. |
| `PATCH` | `/api/notifications/:id/read` | Auth | Mark one notification as read. |
| `PATCH` | `/api/notifications/read-all` | Auth | Mark all caller notifications as read. |
| `GET` | `/api/cart` | Customer | Fetch DB-persisted cart with live `effective_price`, expiry status, and `subtotal`. |
| `POST` | `/api/cart/items` | Customer | Add or increment cart item (`1 <= quantity <= stock`). |
| `PATCH` | `/api/cart/items/:productId` | Customer | Update cart item quantity (`1 <= quantity <= stock`). |
| `DELETE` | `/api/cart/items/:productId` | Customer | Remove item from cart. |
| `POST` | `/api/orders/checkout` | Customer | Simulated payment + atomic transaction validating stock & `expectedTotal` (`402` declined card, `409` stock/price mismatch). |
| `GET` | `/api/orders/me` | Customer | List caller's order history with items. |
| `GET` | `/api/orders/:id` | Owner/Admin | Fetch single order detail and line-item snapshots. |
| `GET` | `/api/admin/orders` | Admin | List all orders with customer info and status filter. |
| `PATCH` | `/api/admin/orders/:id/status` | Admin | Update order status; cancelling an undelivered order atomically restores stock. |
| `GET` | `/api/messages/threads` | Admin | List customer chat threads with last message and unread count. |
| `GET` | `/api/messages/:customerId` | Owner/Admin | Fetch persistent 1-to-1 message history for a customer thread. |
| `POST` | `/api/messages` | Auth | REST fallback/send for a chat message (mirrors `chat:send` and emits `chat:message`). |
| `PATCH` | `/api/messages/:customerId/read` | Owner/Admin | Mark incoming messages in thread as read. |

### 5.3 Socket.IO Event Contract

Handshake requires `auth: { token: "<JWT>" }`. On connection, sockets join `user:<userId>`; `admin` sockets also join `admin:inbox`.

| Event | Direction | Payload | Behavior |
| :--- | :--- | :--- | :--- |
| `chat:send` | Client → Server | `{ customerId?, body, productId?, orderId? }` | Validates role (`customer` forced to own `userId`; `admin` targets `customerId`), persists to `messages`, broadcasts `chat:message` to `user:<customerId>` and `admin:inbox`. |
| `chat:message` | Server → Client | `{ id, customer_id, sender_id, sender_role, body, product_id, order_id, is_read, created_at }` | Appends message live in active chat thread and updates unread badge if closed. |
| `chat:mark_read` | Client → Server | `{ customerId }` | Marks opposite-role messages in thread as read in DB. |
| `alert:price_drop` | Server → Client | `{ notificationId, productId, productTitle, newPrice, previous30dLow, type, message, createdAt }` | Emitted to `user:<customerId>` when a price drop or timed deal satisfies a customer's alert; updates header bell badge and shows toast. |
