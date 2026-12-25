# AI Prompts Log (`prompts.md`)

A chronological log of all prompts and key design selections given to the AI throughout the planning and development of this GED 1005 e-commerce project.

---

## Planning & Specification Phase

### Prompt 1 — Initial Project Discovery & `/grill-me` Kickoff
- **Prompt:**
  > /grill-me 
  > Read @[GED 1005 Project Guidelines.pdf]  This is a concept for a web app—the final feature set is not decided yet. Do not write any code or create any files yet.
  > Right now we are at the planning stage of the project. I have selected the orchastrator model for you.
  >
  > Act as a senior product engineer. Based on this doc:
  >
  > Ask me  clarifying questions to uncover the missing requirements (user roles, core workflow, data persistence, and edge cases).
  >
  > Propose a minimal V1 feature list (3–5 core features max) versus 'Later / Out of Scope' ideas.
  >
  > Recommend a lean tech stack (e.g., React + Express + MySQL, or whatever fits best) and justify why it keeps boilerplate low.
  >
  > Based on my answers, create a SPEC.md file in the root directory containing:
  > Goal: One-sentence summary.
  > V1 Features: Exact user stories with acceptance criteria.
  > Explicit Exclusions: Features we are not building right now (e.g., no OAuth, no admin dashboard yet).
  > Data Schema / API Contract: Core database tables or models and key endpoints.
  > Stop after creating SPEC.md and wait for my approval.
  >
  >
  > Also, we will be maintaining a prompts.md file where you will store each of the prompts given to AI throughput the development of this project. For each prompt, you will also mention: a one line summary of what was asked and what was the result for the prompt.
- **One-line summary:** Asked the AI to act as a senior product engineer, read `GED 1005 Project Guidelines.pdf`, run a clarifying-questions interview, propose a minimal V1 scope and lean tech stack, and generate `SPEC.md` and `prompts.md`.
- **Result:** The AI read `GED 1005 Project Guidelines.pdf`, summarized the core requirements without writing any code or files, and prepared to start the one-question-at-a-time discovery interview.

---

### Prompt 2 — Start the Interview
- **Prompt:**
  > ok. Start
- **One-line summary:** Instructed the AI to begin asking the clarifying product and architecture questions.
- **Result:** The AI asked Question 1 regarding the store business model and niche (`Single-store` vs. `Multi-vendor` vs. `Digital goods`).

---

### Prompt 3 — Discovery Selection: Store Niche & Business Model
- **Prompt / Selection:**
  > (Recommended) Single-store specialty retail (e.g., Desk & Tech Gear) — Customers buy from one Store Admin; cleanly fits shipping & delivery tracking without multi-seller order splitting
- **One-line summary:** Selected a single-store Desk & Tech Gear retail model with Customer and Store Admin roles.
- **Result:** Locked in the niche and two-role architecture, and moved on to selecting the unique Headline Feature.

---

### Prompt 4 — Headline Feature Idea #1 (Exploration Mini-Game)
- **Prompt:**
  > I have two Headline feature ideas on my mind. First is having a game inside the website. the game will be like a exploring game. For each level, there will be some items that can be explored. The items will be available on our website and after each level is finished, a pop up will show that items with link to each item below it. Also, for each level completion, points will be awarded and the points can be used to radem items from the store ,mainly things like coupons, discounts ( all for some minimum amount purchased ) .
- **One-line summary:** Proposed an in-store exploration mini-game where finishing levels reveals catalog items and awards points redeemable for minimum-spend discount coupons.
- **Result:** The AI evaluated the concept's discovery and conversion strengths and invited Idea #2 so both could be compared on V1 build scope.

---

### Prompt 5 — Headline Feature Idea #2 (Two-Sided Price Tracker & Timed Deals)
- **Prompt:**
  > the second idea is that the users will be able to set reminder for a item for a price they want. They can also track an item to know when the lowest price within a month is given by the seller. On the seller side, he will be able to see the average price for which clients are setting reminders to for his item. Seller can also set a special price for a limited duration .
- **One-line summary:** Proposed a two-sided price tracking and timed-deal feature with customer target-price/30-day-low alerts and seller average target-price demand analytics.
- **Result:** The AI compared Idea #1 vs. Idea #2 for V1 complexity and e-commerce fit, recommended Idea #2, and prompted the final decision.

---

### Prompt 6 — Architecture, Edge Cases, V1 Scope & Tech Stack Selections
- **Prompt / Selections:**
  - **Headline Feature:** `(Recommended) Idea #2: Two-Sided Price Tracker & Timed Deals — Target price alerts, 30-day lowest price badge/history, Admin demand analytics (avg target price), and timed special prices`
  - **Real-Time Messaging & Alerts:** `(Recommended) In-app real-time notifications + 1-to-1 Customer↔Admin live chat (WebSockets/Socket.IO) — Zero external email API keys needed; buyers can attach an optional product/order link in chat and get instant price-drop alerts in-app`
  - **User Roles & Cart Persistence:** `(Recommended) Pre-seeded Admin + public Customer signup; public catalog browsing, with DB-persisted cart, price alerts & chat requiring login — Single source of truth in DB without guest-cart merge boilerplate`
  - **Checkout & Edge Cases:** `(Recommended) Built-in Simulated Payment Gateway + Strict Atomic Checkout — Supports test card outcomes (Success / Declined), atomically decrements stock in a DB transaction, and re-verifies active timed-deal expiry on the server before charging (zero external API keys required for graders)`
  - **V1 Scope vs. Exclusions:** `(Recommended) Approve this 5-feature V1 scope & exclusions — Covers the full course rubric cleanly with zero bloat`
  - **Tech Stack:** `(Recommended) React (Vite) + Tailwind + Express + Socket.IO + SQLite (better-sqlite3) in JavaScript — Lowest boilerplate and zero DB setup friction for GitHub grading`
- **One-line summary:** Confirmed the Headline Feature, real-time Socket.IO chat/alerts, auth & DB cart model, simulated atomic checkout, 5-feature V1 scope vs. exclusions, and the React/Express/Socket.IO/SQLite tech stack.
- **Result:** The AI generated `SPEC.md` (Goal, Lean Tech Stack, V1 Features with user stories & acceptance criteria, Explicit Exclusions, SQLite schema, REST API & Socket.IO contracts) and this `prompts.md` log in the project root, then paused for user approval before writing any code.

---

## Implementation Phase

### Prompt 7 — Three-Slice Vertical Development Workflow
- **Prompt:**
  > for each feature , we will use three steps:
  > Slice 1 (Skeleton): Using SPEC.md, scaffold the project folder structure and verify the app runs with a single placeholder page. Stop there.
  >
  > Slice 2 (Data & Auth / Core Model): Implement the database schema and seed script described in SPEC.md, plus the single API route to read/write the primary entity.
  >
  > Slice 3 (Core UI): "Build the main screen UI connected to that API route so I can test the core workflow end-to-end."
- **One-line summary:** Defined a three-slice vertical workflow (Skeleton → Data & API → Connected UI) for implementing each feature.
- **Result:** The AI confirmed the pacing preference (pause after every individual slice vs. every full 3-slice feature) before scaffolding any files.

---

### Prompt 8 — Execute Slice 1 (Skeleton) & Pause After Every Slice
- **Prompt / Selection:**
  > (Recommended) Pause after EVERY slice — Run Slice 1 (Project Skeleton + verified placeholder page) right now and stop for your check before Slice 2
- **One-line summary:** Approved running Slice 1 immediately and pausing for review after every individual slice.
- **Result:** The AI scaffolded `client/` (React + Vite + Tailwind CSS v4 + Socket.IO Client), `server/` (Express + Socket.IO + `better-sqlite3` stubbed for Slice 2), and root scripts in `package.json`, installed all packages with 0 vulnerabilities, verified `better-sqlite3` loads on Node v26, fixed Windows `&`-in-path script invocation for `vite` and `concurrently`, verified `npm run build` plus live REST/Vite-proxy/Socket.IO smoke tests against the placeholder page, and stopped before Slice 2.

---

### Prompt 9 — Execute Slice 2 (Data & Auth / Core Model)
- **Prompt:**
  > move to next slice
- **One-line summary:** Requested advancing to Slice 2 (database schema, seed script, auth foundation, and primary entity read/write API route).
- **Result:** The AI implemented all 9 SQLite tables and indexes from `SPEC.md` in `server/src/db/index.js`, created an idempotent `server/src/db/seed.js` script (with `--reset` support, seeded Admin/Customer accounts, 10 Desk & Tech Gear products, 30-day `price_history`, sample alerts, notifications, order, and chat thread), added JWT/role auth middleware and `/api/auth` routes, built `/api/products` and `/api/admin/products` read/write routes (including timed deals, demand analytics, 30-day-low calculations, and soft-deactivation), verified idempotency and all CRUD/auth/RBAC flows end-to-end, and stopped before Slice 3.

---

### Prompt 10 — Execute Slice 3 (Core UI)
- **Prompt:**
  > move to slice 3
- **One-line summary:** Requested building the main screen UI connected to the Slice 2 Auth and Products API routes for end-to-end testing.
- **Result:** The AI built the connected React/Tailwind frontend (`api.js`, `pricing.js`, `AuthContext`, `Navbar`, `ProtectedRoute`, `CatalogPage`, `ProductDetailPage` with 30-day price history timeline & deal badges, `AuthPage` with demo credential quick-fill, `ProfilePage`, and `AdminProductsPage` with inventory CRUD, demand metrics, and timed-deal modal), verified `npm run build` plus live Vite-proxy API and SPA route checks, and stopped so the user can test the core workflow end-to-end.

---

### Prompt 11 — UI Demo Workflow, Product Scraping/Drive Hosting, Documentation & GitHub/Testing Setup (`/swarm`)
- **Prompt:**
  > The ui design of this part is not satisfactory to me. Create a new UI. 
  >
  > From now on, before working on any ui design, you will first show a demo of it using stitch or figma and show it and await confirmation. 
  > secondly, we will will need a lot of product data for this website. Based on the type of our project, run web scrapping scripts and collect product data. Now for tha image hosting, you can create a folder on this gmails google drive and use that. 
  > Thirdly, maintain a documentation file for this project. The documentaiton file will have data like: what the project is about, what are the features, details of each feature, instructions to for using features of the website, authentication data to be used when showing data and other project related info. 
  >
  > fourthly, i have created a github repository. link: https://github.com/NurTamim331/meow-mart.git . 
  > you will upload version after each feature is done and passed all the tests ( in case i forgot,  you have to crated multiple tests for each of our website features ) . The README.md file should focus be well structured and detailed including setup instructions and a brief description of our headlining feature
  >
  >
  > /swarm
- **One-line summary:** Requested a demo-first UI redesign in Stitch/Figma (awaiting approval before any UI edits), web-scraped product data with Google Drive image hosting, a comprehensive `DOCUMENTATION.md`, and GitHub repo setup (`https://github.com/NurTamim331/meow-mart.git`) with `README.md` and automated feature tests via `/swarm`.
- **Result:** Completed the coordinated `/swarm` deliverables: (1) created a 5-screen Figma UI redesign demo (`https://www.figma.com/design/TLhjWnJrenORXua1MRyeUd`) with zero edits to `client/` pending approval; (2) scraped **48 real Desk & Tech Gear products** across 8 categories (`server/data/scraped_products.json`), updated `seed.js` (4 users, 48 products, 8 active deals, 3 out-of-stock, 197 `price_history` rows, 17 alerts, 5 notifications, 3 orders, 4 messages), and created Google Drive folder `"Meow Mart Product Images"` (`1p-gQFfeQ_S4hpXwu8IjX-Q48F4BjCsLG`, **48/48 images uploaded**, UTF-8 without BOM verified; awaiting decision on public Drive links vs. backend proxy); (3) created comprehensive `DOCUMENTATION.md` and GitHub-ready `README.md` with setup, headline feature overview, demo credentials, and exact counts; and (4) added 4 `node:test` suites (22/22 tests passing across `npm test` and `npm --prefix server test`) and initialized Git on `main` pointing to `origin` (`https://github.com/NurTamim331/meow-mart.git`, verified reachable & empty, no push yet).

---

### Prompt 12 — Mint/White/Tomato UI Demo Options, Keep Drive Private & Hold Git Push (`/swarm`)
- **Prompt:**
  > 1. the UI design is not satisfactory. For the color combination, use  Mint and white as main colors with tomato for  focused parts. Use amazon type structure but less information packed. You can give me 4-5 demo options so that i can choose fast.
  > 2. keep the google drive folder private  for now. 
  > 3. Don't push yet. wait until this feature is complete with all 3 slices getting agreed and passing all the tests. 
  >
  > /swarm
- **One-line summary:** Requested 4–5 fast-pick UI demo options using a Mint & White palette with Tomato accents and a cleaner Amazon-style structure, instructed to keep the Google Drive folder private for now, and held the GitHub push until all 3 slices are approved and passing all tests.
- **Result:** Updated `DOCUMENTATION.md`, `README.md`, and this `prompts.md` entry to record that the Google Drive folder `"Meow Mart Product Images"` remains **private for now** (verified source CDN URLs active by default) and that the GitHub push to `origin main` is **held** until the feature is complete with all 3 slices approved and passing all tests. Generated and visually verified 5 Mint/White/Tomato Amazon-style low-density UI options in Stitch (project `13954173050965692984`) without modifying `client/` pending user selection.

---

### Prompt 13 — 5 New Color Palettes & Body Structures in Stitch
- **Prompt:**
  > no. i don't like this color combination. Can you give me 5 different color combinations with different body structures?
- **One-line summary:** Rejected the Mint/White/Tomato color combination and requested 5 new UI demo options with distinct color palettes and body structures.
- **Result:** Set aside the Mint/White/Tomato Stitch options (project `13954173050965692984`) and began generating 5 new UI demo options featuring distinct color palettes and body structures in a fresh Stitch project, with zero edits made to `client/` pending user selection.

---

### Prompt 14 — Approve & Implement Obsidian and Electric Lime UI
- **Prompt:**
  > use obsidian and electric lime UI
- **One-line summary:** Selected Option 2 (**Obsidian & Electric Lime — Hardware Lab Bento Mosaic**) from the Stitch demos to replace the Slice 3 frontend UI.
- **Result:** Rebuilt `client/` (`index.html`, `index.css`, `App.jsx`, `Navbar.jsx`, new `CommandSearch.jsx` with `⌘K`/`Ctrl+K`, `ProtectedRoute.jsx`, `CatalogPage.jsx`, `ProductDetailPage.jsx`, `AuthPage.jsx`, `ProfilePage.jsx`, and `AdminProductsPage.jsx`) in the `#0E0F12` obsidian / `#16181D` graphite / `#B6F500` electric lime aesthetic with live 30d-lows ticker, asymmetric bento mosaic, SVG 30-day step/area price chart, and searchable 48-product admin inventory table. Verified `npm run build` and `npm test` (22/22 passing across 4 suites), visually verified in browser, updated `README.md`/`DOCUMENTATION.md`, and prepared the baseline commit/push to `origin main`.

---

### Prompt 15 — Push Credential Hygiene Fix & Confirm Git History Impact
- **Prompt:**
  > go with option 1. 
  > but since  you already made a previous commit with those cridentials, won't this cause any problem? if yes, fix them
- **One-line summary:** Approved committing and pushing the hardcoded-credential removal (and README Features & Status table) to `origin main`, and asked whether the prior commit (`cd1c5ff`) still poses a problem.
- **Result:** Committed and pushed the security-hygiene changes (env/CSPRNG JWT secret, env/one-time generated seed passwords, random per-run test credentials, env-backed demo quick-fill on `/login`, and updated `README.md`/`DOCUMENTATION.md`) to `origin main` without rewriting history. Explained that `cd1c5ff` holds only local demo/test strings (no real external secrets), so marking that historical incident resolved/ignored in GitGuardian is sufficient—or history can be rewritten later if full removal from `cd1c5ff` is preferred.
