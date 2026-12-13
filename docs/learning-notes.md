# Learning notes

What this project exercises, and how I'd explain the choices in an interview. Each answer points at the code that backs it up.

## Concepts practised

| Concept | Where to look |
|---|---|
| Service layer with thin controllers | `app/Services/*`, `app/Http/Controllers/**` |
| Pessimistic locking inside transactions | `lockForUpdate()` in `ReservationService`, `SessionService`, `OrderService`, `CheckoutService`, `TournamentService` |
| Interval arithmetic and time zones | `PricingService::quoteIntervals`, `AvailabilityService` |
| Money as integers, rounding rules | `BillCalculator`, `config/cuespace.php` |
| Revenue recognition (deposits as liabilities) | `AnalyticsService::revenueInvoices`, `AnalyticsTest` |
| Ledgers (stock, points) instead of mutable counters | `stock_movements`, `loyalty_transactions` |
| Role-based access on the server | `EnsureRole` middleware, route groups in `routes/web.php`, `AccessAndPagesTest` |
| Bracket generation (byes, seeding, linked matches) | `TournamentService::generate` |
| Scheduled jobs | `routes/console.php` (`cuespace:sweep`) |
| Inertia + React + TypeScript typed props | `app/Support/Present.php`, `resources/js/types` |
| Accessible, reduced-motion-aware UI | `useReducedMotion`, semantic headings, labelled inputs |
| Feature tests that drive HTTP, not internals | `tests/Feature/CueSpace/*` |
| Browser QA automation | puppeteer page walk described in `qa-report.md` |

## Interview Q&A

**Q: Two members try to book the same table for the same slot at the same moment. What happens?**
Both requests enter `ReservationService::create`, which opens a transaction and runs `SELECT … FOR UPDATE` on the `pool_tables` row. The second request waits. When the first commits, the second re-runs the overlap check under the lock, finds the new booking, and fails with a validation error on `starts_at`. A unique index can't express "no overlapping ranges", so the lock plus a re-check is what guarantees it.

**Q: Why not check availability in the controller and then insert?**
That's a check-then-act race: two requests can both pass the check before either inserts. The check has to happen inside the same transaction that writes, after the lock is taken.

**Q: Why are prices integers?**
Floats can't represent most decimal fractions exactly, so sums drift (0.1 + 0.2 ≠ 0.3). Rupiah has no subunit in practice, so everything is stored and computed as whole rupiah. Rounding happens once, at a defined point in the bill: round *up* to Rp500 after tax.

**Q: Walk me through how a session is priced.**
The session's played intervals (start → pause, resume → end) are walked minute by minute. For each minute the highest-priority active rate rule for that table type, weekday and time of day is chosen. Consecutive minutes on the same rule become a segment with its own subtotal. If the total is under 30 minutes, it's topped up to the minimum at the rate in effect. The same function quotes a future booking, so online and counter prices can't disagree. `PricingTest` covers happy-hour splits and cross-midnight windows.

**Q: How do you avoid counting a deposit twice in revenue?**
A paid booking deposit is a liability, not revenue. Revenue comes from paid invoices, but a deposit invoice is only counted if its booking ended as a no-show. Otherwise the deposit shows up as `prepaid_credit` on the final session invoice, and revenue there is `total + prepaid_credit`. Refunded and void invoices are excluded everywhere. `AnalyticsTest` walks a deposit through each path.

**Q: Why keep a stock ledger instead of just decrementing `products.stock`?**
The ledger explains every change (sale, return, restock, adjustment, who, which order) and can be audited. `products.stock` is kept as a cached total for fast reads, and the tests assert it always equals the ledger sum. The same idea applies to loyalty points.

**Q: How is authorization enforced?**
Three layers. Route groups carry `role:` middleware (a member can't reach `/pos` or `/admin`). Controllers scope lookups to the current user for member-owned records, so another member's booking returns 404 and leaks nothing. Specific rules live in the controller or service, e.g. an admin may only manage cashiers and nobody can edit their own role. `AccessAndPagesTest` checks pages *and* POST endpoints, because hiding a button proves nothing.

**Q: A cashier double-clicks "Charge". Do you charge twice?**
No. Checkout locks the session row and refuses if an invoice already exists, so the second request gets a validation error. The front end also disables the button while the request is in flight, but the server is what guarantees it.

**Q: How do knockout brackets handle 6 players?**
Pad to the next power of two (8). The top seeds get byes in round 1. Every match stores `next_match_id` and `next_slot`, so recording a result writes the winner straight into the next match. When both slots are filled, that match becomes `ready`. The final's winner becomes the tournament champion.

**Q: What broke in production that didn't break in development?**
The owner dashboard returned 500 only after `npm run build`. Another page imported a component *from* the dashboard page, so Vite bundled the dashboard as a shared chunk instead of its own entry, and Laravel's manifest lookup for the page failed. In dev the Vite server resolves modules on demand, so nothing showed. Fix: shared UI moved into `components/`, plus a test that fails if any page imports another page.

**Q: Why is the seeder slow (about a minute)?**
It doesn't insert rows directly. It drives the real services through about eight weeks of simulated club activity: bookings, walk-ins, orders, payments, voids, shifts, tournaments. That's slower, but every seeded row went through the same rules as production code, and a broken rule shows up as a seeding error.

**Q: What would you change for real scale?**
Pre-aggregate analytics per day (or cache per range), queue notifications, add real-time floor updates with websockets, replace simulated payments with a gateway sandbox using webhooks and idempotency keys, add CI, and load-test the booking path for lock contention.

**Q: How did you use AI on this project?**
The project was built with Claude Code from a detailed written brief. The AI generated most of the code. The checks were automated tests, an integrity script over the seeded data, and browser QA; the bugs those found are listed in `qa-report.md`. The parts worth discussing in an interview are the rules and trade-offs above, and they can all be traced to code and tests in the repository.
