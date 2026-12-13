<p align="center">
  <img src="docs/banner.svg" alt="CueSpace — billiard club operations platform" width="100%">
</p>

<p align="center">
  <img alt="Laravel 12" src="https://img.shields.io/badge/Laravel-12-0c100e?style=flat-square&logo=laravel&logoColor=f3ede1&labelColor=123b2a">
  <img alt="React 19" src="https://img.shields.io/badge/React-19-0c100e?style=flat-square&logo=react&logoColor=f3ede1&labelColor=123b2a">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5-0c100e?style=flat-square&logo=typescript&logoColor=f3ede1&labelColor=123b2a">
  <img alt="Inertia 2" src="https://img.shields.io/badge/Inertia-2-0c100e?style=flat-square&labelColor=123b2a">
  <img alt="Tailwind CSS 4" src="https://img.shields.io/badge/Tailwind_CSS-4-0c100e?style=flat-square&logo=tailwindcss&logoColor=f3ede1&labelColor=123b2a">
  <img alt="PHPUnit: 59 tests passing locally" src="https://img.shields.io/badge/PHPUnit-59_passing_(local)-0c100e?style=flat-square&labelColor=b08d57">
  <img alt="Status: portfolio project" src="https://img.shields.io/badge/status-portfolio_project-0c100e?style=flat-square&labelColor=6b2737">
</p>

# CueSpace

**Operations platform for a billiard & social club**: table bookings with a live floor plan, a cashier POS with per-minute billing, F&B and stock, memberships and points, tournament brackets, and an owner dashboard that reports straight from transactions.

> **Independent portfolio project.** CueSpace is a fictional venue. Every member, booking, payment and number shown here is synthetic seed data. Payments are **simulated**: there's no payment gateway, bank or tax-authority integration. Not client work, and not deployed anywhere yet.

---

## Contents

- [Why this project](#why-this-project)
- [Screenshots](#screenshots)
- [What each role can do](#what-each-role-can-do)
- [Business rules](#business-rules)
- [Architecture](#architecture)
- [Running it locally](#running-it-locally)
- [Testing & QA](#testing--qa)
- [Security notes](#security-notes)
- [Project docs](#project-docs)
- [How this was built](#how-this-was-built)

## Why this project

A billiard hall looks simple until you write it down. One table can be booked online, walked into, paused for dinner, extended into someone else's booking, and billed at three different rates in one evening. Food is ordered at the table and must leave the stockroom exactly once. A deposit must count as revenue only once: when the guest pays the final bill, or when they don't show up.

CueSpace models those rules in a single service layer that the booking site, the POS and the reports all share, so the price a member sees online is the price the cashier charges, and the number the owner sees comes from the same invoices.

## Screenshots

All screenshots are taken from the running app (headless Chrome via `puppeteer-core`) against the seeded demo database.

| | |
|---|---|
| ![Landing page with live floor](docs/screenshots/01-landing.png) **Landing page:** live floor status, rates, membership tiers | ![Login with demo accounts](docs/screenshots/02-login-demo-accounts.png) **Sign in:** one-click demo accounts (demo mode only) |
| ![Member home](docs/screenshots/03-member-home.png) **Member home:** upcoming bookings, receipts, tier progress | ![Booking](docs/screenshots/04-member-booking.png) **Booking:** pick a day, time and table; price is quoted by the same engine the POS uses |
| ![Membership](docs/screenshots/05-member-membership.png) **Membership:** points ledger and tier benefits | ![POS floor](docs/screenshots/06-pos-floor.png) **Cashier floor:** live timers, overdue tables, arrivals to check in |
| ![Live session](docs/screenshots/07-pos-live-session.png) **Live session:** per-rate breakdown, F&B tab, deposit credit | ![Invoice](docs/screenshots/08-invoice.png) **Invoice:** split payments, change due, PDF export |
| ![Admin operations](docs/screenshots/09-admin-operations.png) **Operations today:** bookings by hour, low stock, activity | ![Rates](docs/screenshots/10-admin-rates.png) **Rates & happy hour:** weekly price grid computed from the rules |
| ![Floor editor](docs/screenshots/11-admin-floor-editor.png) **Floor editor:** drag tables to arrange the plan | ![Bracket](docs/screenshots/12-admin-bracket.png) **Knockout bracket:** byes, seeding, click-to-score |
| ![Round robin](docs/screenshots/13-round-robin-standings.png) **Round robin:** standings and fixtures | ![Owner dashboard](docs/screenshots/14-owner-dashboard.png) **Owner dashboard:** revenue, occupancy, peak hours, period-over-period |
| ![Reports](docs/screenshots/15-owner-reports.png) **Reports:** daily / weekly / monthly, export to PDF and CSV | |

## What each role can do

Roles are enforced on the server (route middleware + ownership checks). Hiding a button is never the only protection.

**Member (customer)**
- Register, sign in, and book a regular or VIP table by date, start time and duration on an interactive floor plan
- 15-minute payment hold → simulated QRIS / card / transfer payment → confirmation, receipt and notification
- Pre-order food & drinks for a booking; follow a live table clock and running bill while playing
- Membership tiers (Classic → Silver → Gold → Black) with table/F&B discounts, point multipliers and longer booking windows
- Register for tournaments (entry fee charged, refunded on withdrawal or cancellation)
- Booking history, receipts as PDF, in-app notifications

**Cashier**
- Shift-based POS: open a shift with a cash float; every payment is tied to it
- Start walk-ins (guest or member), check in bookings, pause/resume, extend (refused if it would collide with the next booking), stop
- Add F&B to a table or sell at the counter; stock moves in the same transaction
- Promo codes, member discounts, split bill (2–4 ways or custom), cash tendered and change
- Close shift with a counted drawer; variance against expected cash is recorded

**Admin**
- Tables (status, maintenance, drag-and-drop floor layout), rate rules & happy hours
- Reservations (filter, search, cancel with refund), products, inventory ledger and adjustments
- Members (tier, manual points with reason), staff (cashiers only), promos, tournaments (knockout or round robin; draw, score, advance)
- Transactions with void (reverses points and promo usage), full audit log

**Owner**
- Executive dashboard: revenue split, occupancy, sessions, average ticket, new members, payment mix, peak-hour heatmap, revenue by table, top products with margin, staff performance, booking cancellation / no-show rates, all with comparison to the previous period
- Daily, weekly and monthly reports exported as **PDF** (dompdf) and **CSV**
- Everything an admin can do, plus managing admins

## Business rules

These live in `app/Services` and `config/cuespace.php` and are covered by feature tests.

| Area | Rule |
|---|---|
| Opening hours | 10:00–24:00 (Asia/Jakarta); bookings snap to a 30-minute grid |
| Bookings | 60–240 minutes, at least 30 minutes ahead, within the tier's booking window (7–30 days), at most 3 upcoming per member |
| Conflicts | No overlapping booking or live session on the same table; extensions that would run into the next booking are refused |
| Payment hold | Unpaid bookings release automatically after 15 minutes (`cuespace:sweep`, every 5 minutes) |
| Cancellation | Free until 2 hours before start (deposit refunded); later cancellations go through the venue |
| No-show | 20 minutes after start without check-in → deposit is forfeited and counted as revenue |
| Pricing | Per-minute, split across every rate window the session crosses (happy hour, weekend prime, VIP); paused time is not billed; minimum 30 minutes |
| Bill order | member discount → promo → 10% PB1 tax (simulated) → round **up** to Rp500 → booking deposit credit |
| Points | 1 point per Rp20.000 paid × tier multiplier; tier follows lifetime points and never drops; voids reverse points |
| Stock | Sales, returns, restocks and adjustments are all ledger rows; stock never goes negative |
| Revenue | Computed at request time from paid invoices; a deposit counts once (at checkout or on no-show); void/refunded invoices never count |
| Money | Integer rupiah everywhere (no floats) |

## Architecture

```
React 19 pages (Inertia 2, TypeScript, Tailwind 4, Recharts)
        │  typed props, no client-side business rules
Laravel 12 controllers ── FormRequest validation ── role middleware / ownership checks
        │
app/Services  ← the only place rules live
  PricingService · BillCalculator · AvailabilityService · ReservationService
  SessionService · OrderService · CheckoutService · PaymentRecorder
  LoyaltyService · ShiftService · TournamentService · AnalyticsService
        │  DB::transaction + lockForUpdate on the contended row
Eloquent models (21) ── SQLite locally, MySQL-compatible schema
```

- **Concurrency:** every change to money, stock, schedule or capacity runs inside `DB::transaction` and locks the contended row (table, product, reservation, invoice) with `lockForUpdate`.
- **One price engine:** the booking quote, the POS running bill, the checkout and the PDF receipt all call `PricingService` + `BillCalculator`.
- **Audit trail:** staff and owner mutations write `AuditLog` rows (who, what, subject, properties, IP).
- **Scheduler:** `php artisan cuespace:sweep` expires unpaid holds and marks no-shows; scheduled every five minutes without overlap.

More: [docs/architecture.md](docs/architecture.md) · [docs/erd.md](docs/erd.md)

## Running it locally

Requirements: PHP 8.2+ (pdo_sqlite, intl, gd, zip), Composer 2, Node 20+.

```bash
git clone <repository-url> cuespace && cd cuespace
composer install
npm install
cp .env.example .env
php artisan key:generate
touch database/database.sqlite
php artisan migrate --seed     # ~1 minute: simulates ~8 weeks of club activity
php artisan storage:link
npm run build
php artisan serve              # http://localhost:8000
```

Optional, in a second terminal, to run the hold-expiry / no-show sweeper:

```bash
php artisan schedule:work
```

**Demo accounts** (seeded, synthetic; password `password` for all):

| Role | Email |
|---|---|
| Owner | `owner@cuespace.test` |
| Admin | `admin@cuespace.test` |
| Cashier | `cashier@cuespace.test` |
| Member | `member@cuespace.test` |

The login screen shows these as one-click buttons only while `CUESPACE_DEMO_MODE=true`. Set it to `false` for anything with real users.

## Testing & QA

```bash
php artisan test
```

Latest local run: **59 tests, 856 assertions, all passing.** There is no CI pipeline yet; these numbers come from running the suite on a development machine.

| Suite | Covers |
|---|---|
| `PricingTest` | happy-hour splits, weekend/VIP prime, per-minute rounding, 30-minute minimum, cross-midnight rules, bill order |
| `BookingTest` | hold → pay → confirm, overlap, opening hours, grid, lead time, tier window, 3-booking limit, maintenance tables, hold expiry, free vs late cancellation, no-show forfeits, other members' bookings return 404 |
| `SessionCheckoutTest` | shift required, pause/resume billing, F&B stock, split bill with change, wrong totals refused, double checkout refused, points & promo usage, void reversal, extension conflicts, check-in with pre-order and deposit credit, oversell blocked, stock ledger consistency, shift variance |
| `TournamentTest` | entry fee & capacity, 6-player knockout with byes through to a champion, round robin (n·(n−1)/2 pairings, standings), cancellation refunds |
| `AnalyticsTest` | revenue recognition for deposits, no-shows and voids; PDF and CSV exports |
| `AccessAndPagesTest` | every page renders for its role, role boundaries on pages **and** mutations, guest redirects, private invoices, no role escalation on register, deactivated staff can't sign in, admin can't manage admins, image upload validation, security headers |
| `FrontendStructureTest` | no page imports another page (that pattern breaks Vite's manifest in production builds), and every rendered Inertia page exists |

Browser QA was done against the running app:
- An automated walk through **44 pages across 5 roles** checks status codes, console errors, failed requests, horizontal overflow, and leaked `undefined`/`NaN` text.
- Manual end-to-end runs of the cashier flow (walk-in → F&B → stop → 2-way split with cash change) and the member flow (hold → simulated payment → confirmation).

The results and the bugs fixed along the way are in [docs/qa-report.md](docs/qa-report.md).

## Security notes

- Authorization is server-side: `role:` middleware on every route group, plus ownership checks (members get a 404 for someone else's booking or invoice)
- Registration always creates a customer; a submitted `role` field is ignored
- Login refuses deactivated accounts; login, booking, payment, ordering and lookup endpoints are rate-limited
- CSRF on every mutation; security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, HSTS on HTTPS)
- Uploads are restricted to real images (jpg/png/webp, ≤ 2 MB, ≤ 4000 px) and stored under random names
- `.env` is git-ignored; `.env.example` contains no secrets

## Project docs

| Doc | What's in it |
|---|---|
| [architecture.md](docs/architecture.md) | Layers, request flow, transactions and locking, scheduler, decisions and trade-offs |
| [erd.md](docs/erd.md) | Entity-relationship diagram (Mermaid) and table notes |
| [case-study.md](docs/case-study.md) | Problem, approach, hard parts, results, what I'd do next |
| [learning-notes.md](docs/learning-notes.md) | Concepts practised and interview-style Q&A |
| [deployment.md](docs/deployment.md) | How it *could* be deployed (MySQL, queue, scheduler, HTTPS); nothing is deployed yet |
| [qa-report.md](docs/qa-report.md) | Test inventory, browser QA method and results, bugs found and fixed |

## How this was built

CueSpace was built by **Rizkan Aziz** with substantial AI assistance (Claude Code). The scope, the business rules and the product decisions came from a written brief. The code was generated and refined iteratively with the AI, then checked with the automated tests and browser QA described above. It is a learning and portfolio project. It is not production software and was not built for a client.
