# Architecture

CueSpace is a server-rendered single-page app: Laravel owns routing, auth, validation and every business rule; React renders pages that Inertia hydrates with typed props. There is no separate public API and no client-side state store.

## Layers

| Layer | Where | Responsibility |
|---|---|---|
| Pages | `resources/js/pages/**` | Render props, collect input, call routes. No pricing or permission logic. |
| Shared UI | `resources/js/components/cue/**` | Floor plan (SVG), bracket, menu picker, payment form, design-system primitives |
| Routes | `routes/web.php` | Four role groups (`customer`, `pos`, `admin`, `owner`) behind `auth` + `role:` middleware; throttles on public-facing writes |
| Controllers | `app/Http/Controllers/{Customer,Pos,Admin,Owner}` | Thin: validate, check ownership, call one service, redirect with a flash message |
| Services | `app/Services` | All rules. Pure where possible (pricing, bill maths), transactional where state changes |
| Presenters | `app/Support/Present.php` | One place that shapes models into the props the pages expect |
| Models | `app/Models` (21) | Relations, casts, scopes, status constants. No business workflows |

## Services

| Service | Does |
|---|---|
| `PricingService` | Splits a time range across rate rules (happy hour, weekend prime, VIP, all-day fallback), minute by minute, including ranges that cross midnight |
| `BillCalculator` | Pure function: table + F&B → member discount → promo → tax → round up to Rp500 → deposit credit |
| `AvailabilityService` | Free/taken grid for a day; conflict checks against bookings and live sessions |
| `ReservationService` | Create (hold), pay, cancel/refund, sweep expired holds and no-shows |
| `SessionService` | Walk-in start, check-in, pause/resume, extend, end (freezes billed minutes and frees the table) |
| `OrderService` | Add/remove items with stock movements; pre-orders follow the booking into the session |
| `CheckoutService` | Preview and settle a session or counter sale; void with reversal of points and promo usage |
| `PaymentRecorder` | Validates split payments (sum must equal the amount due; cash may be over-tendered) |
| `LoyaltyService` | Points earned/reversed, ledger rows, tier upgrades by lifetime points |
| `ShiftService` | Open/close a cash shift; expected cash = float + cash takings; variance |
| `TournamentService` | Registration with entry fee, knockout draw with byes and seeding, round robin, result entry and advancement, standings |
| `AnalyticsService` | Every dashboard and report figure, computed from invoices, sessions and reservations at request time |

## Request flow: a cashier checkout

```
POST /pos/sessions/{code}/checkout
  └─ role:cashier,admin  →  SessionController@checkout (validates payments[])
       └─ CheckoutService::checkoutSession()
            DB::transaction:
              lock play_sessions row (lockForUpdate) → must be ended, must not have an invoice
              lock promo row if a code was given → still valid? usage left?
              BillCalculator → totals (same maths as the live preview)
              PaymentRecorder → split payments balance? change due?
              insert invoice + payments, mark orders billed
              LoyaltyService → points & tier, ledger row
              promo.used_count++, AuditLog::record()
       └─ redirect → /invoices/{number}  (flash: "Payment complete.")
```

A second checkout of the same session waits on the row lock, sees the invoice and fails with a validation error instead of charging twice. `SessionCheckoutTest` covers this.

## Transactions and locking

Every write that touches money, stock, schedule or capacity runs in `DB::transaction` and locks the row other requests would race on:

| Contended resource | Locked row | Example race prevented |
|---|---|---|
| A table's schedule | `pool_tables` | Two members booking the same slot; a walk-in started on a table that was just booked |
| Stock | `products` | Two tabs ordering the last portion; a removal and a sale crossing |
| A session | `play_sessions` | Double checkout; extending while the clock is being stopped |
| A booking | `reservations` | Paying, cancelling or checking in the same booking twice |
| A promo code | `promos` | The last use of a limited code going to two bills |
| An invoice | `invoices` | Voiding twice (points and promo usage reversed once) |
| Tournament capacity and brackets | `tournaments`, `tournament_matches` | The 17th player in a 16-player bracket; two results advancing into the same slot |
| One open shift per cashier | `users` (the cashier) | Opening two shifts from two browser tabs |

## Errors

Rule violations throw `App\Exceptions\BusinessRuleException` with a field name. `bootstrap/app.php` renders it as a normal validation error, so Inertia shows it next to the right input and the request is rolled back. 403/404 render a branded error page; 500/503 do the same outside local and testing.

## Scheduler

`php artisan cuespace:sweep` runs every five minutes (`withoutOverlapping`):
- unpaid holds older than 15 minutes → `expired`
- confirmed bookings 20 minutes past start with no check-in → `no_show` (deposit kept as revenue, member notified)

## Front end

- React 19 + TypeScript, Inertia 2, Tailwind 4 with a custom token set (ink, night, felt, cream, brass, VIP burgundy). Fraunces / Hanken Grotesk / JetBrains Mono.
- The floor plan is a single SVG in a 1000×640 coordinate space that the booking page, POS, landing page and the admin drag-to-arrange editor all reuse.
- Live clocks tick on the client from `started_at` / `paused_seconds`; the server stays the source of truth for billing.
- Charts (Recharts) skip their animation when the visitor prefers reduced motion.
- Pages never import other pages. Shared UI lives in `components/`, because a page imported by another page stops being its own Vite entry and the production manifest lookup fails. `FrontendStructureTest` enforces this.

## Decisions and trade-offs

| Decision | Why | Cost |
|---|---|---|
| Inertia instead of a REST API + SPA | One auth/session model, server-side validation messages for free, no duplicated types for the API | Not reusable by a mobile app without adding an API |
| Integer rupiah, rounding up to Rp500 | No float errors; matches how cash is handled at a counter | Rounding rule is hard-coded in one place (`config/cuespace.php`) |
| Analytics computed at request time | Numbers can't drift from the invoices; easy to audit | Heavier queries; would need caching or roll-up tables at real scale |
| Deposit = liability until checkout/no-show | Revenue isn't counted twice or too early | More states to test (that's what `AnalyticsTest` is for) |
| SQLite locally, MySQL-compatible schema | Zero setup for reviewers | Some date functions differ; only Laravel's portable query builder is used in app code |
| Simulated payments | Portfolio project: no real money, no gateway keys | Gateway webhooks/idempotency aren't exercised |
