# QA report

Date: 13 December 2026 · Environment: macOS, PHP 8.2.28, Node 23.10, SQLite, Chrome 158 (headless, via `puppeteer-core`) and the Claude desktop app's built-in browser.

Everything below was actually run. There is no CI pipeline yet, so these results are from a development machine.

## 1. Automated tests

```
php artisan test
Tests:    59 passed (856 assertions)
Duration: ~4.5 s
```

| Suite | Tests | Focus |
|---|---:|---|
| `CueSpace\PricingTest` | 6 | Rate splitting, rounding, minimum, cross-midnight, bill order |
| `CueSpace\BookingTest` | 8 | Hold/pay/confirm, every booking rule, expiry, cancellation, no-show, ownership |
| `CueSpace\SessionCheckoutTest` | 7 | POS lifecycle, split bill, stock, points/promos/void, extension conflicts, check-in, shift variance |
| `CueSpace\TournamentTest` | 4 | Entry fees, capacity, knockout with byes to a champion, round robin, cancellation refunds |
| `CueSpace\AnalyticsTest` | 2 | Revenue recognition (deposit, no-show, void), PDF/CSV export |
| `CueSpace\AccessAndPagesTest` | 7 | 50+ page renders by role, role boundaries for pages and mutations, auth edge cases, uploads, headers |
| `CueSpace\FrontendStructureTest` | 2 | Build-safety guard for Inertia pages |
| Starter-kit auth & settings tests | 23 | Login, registration, password reset, email verification, profile, password |

Static checks in the same run: `tsc --noEmit` clean, ESLint clean, Pint (PSR-12 + Laravel preset) clean, `npm run build` succeeds.

## 2. Data integrity check on the seeded database

The seeder simulates about eight weeks of activity *through the real services* (bookings, walk-ins, pauses, F&B, checkouts, voids, shifts, tournaments), so the seed is itself an end-to-end test. A standalone script then checks invariants:

| Check | Result |
|---|---|
| Ended sessions without an invoice | 0 |
| Products with negative stock | 0 |
| Products where `stock` ≠ sum of the stock ledger | 0 |
| Overlapping sessions on one table | 0 |
| Overlapping active bookings on one table | 0 |
| Shifts left open | 1 (the cashier currently on duty, as intended) |

## 3. Browser QA

### Automated page walk

A puppeteer script signs in as each role and opens every page: 6 guest, 12 member, 6 cashier, 15 admin and 6 owner URLs. For each page it records:
- the HTTP status
- console errors and uncaught exceptions
- failed or 4xx/5xx sub-requests
- horizontal overflow at 1440 px
- any visible `undefined`, `NaN` or `[object Object]`
- whether every chart rendered

**Final run: 44/44 pages clean.** It also hit two intentional probes: an unknown URL and another member's booking. Both return the branded 404 page.

### Manual end-to-end runs (in-app browser)

| Flow | Steps | Result |
|---|---|---|
| Cashier | Open shift → start walk-in on R05 → add Espresso + Chicken Rice Bowl → stop clock → split 2 ways → cash tendered Rp50.000 → charge | Bill Rp96.500 (30-min minimum Rp27.500 + F&B Rp60.000 + 10% tax, rounded up). Invoice shows both payments and Rp2.000 change. Table freed on stop |
| Member | Book → Tue 19:00, 2 h → VIP V01 → hold → simulated QRIS | Quote Rp188.500 (Rp180.000 − 5% Silver + tax, rounded). Status Confirmed, receipt issued, notification badge, pre-order panel available |

## 4. Bugs found and fixed

| # | Found by | Problem | Fix |
|---|---|---|---|
| 1 | `AnalyticsTest` | `CarbonPeriod` imported from the wrong namespace, so the owner dashboard and reports would throw a 500 | Import `Carbon\CarbonPeriod` |
| 2 | Page walk (production build) | `/owner` returned 500: the owner staff page imported a component *from the owner dashboard page*, so Vite folded the dashboard into a shared chunk and the manifest had no entry for it | Moved `StaffTable` to `components/cue/staff-table.tsx`; added `FrontendStructureTest` so it can't come back |
| 3 | `BookingTest` | A freshly created `User` model had no `is_active` value until reloaded, so role checks in the same request returned 403 | Model `$attributes` defaults mirror the column defaults |
| 4 | Page walk | Horizontal overflow on the bracket page and the transactions filters (grid columns sized to content) | `minmax(0,1fr)` grid columns; `min-width: 0` on inputs |
| 5 | Screenshots | Public header was cream-on-cream on light public pages (e.g. tournaments for guests) | Header is solid by default; only the landing hero overlays it |
| 6 | Manual cashier run | After stopping, the big clock showed the billed minimum (00:30:00) instead of time actually played | Clock shows real played time; the bill keeps the minimum |
| 7 | Screenshots | Charts animated even with `prefers-reduced-motion` | `useReducedMotion` hook disables Recharts animation |
| 8 | Page walk | Settings, invoice and empty "My table" pages had no `<h1>` | Added headings |
| 9 | Page walk | Auth inputs had no `name` attributes (password managers and autofill) | Added names |
| 10 | Data check | One seeded session ended without an invoice | Seeder logs and reports skipped steps; re-seed verified 0 |
| 11 | Dashboard review | Seeded traffic peaked at opening time (every table started at 10:00), which no real hall does | Seeder now staggers first sessions and turns tables faster in the evening; peak is 18:00–20:00 |
| 12 | Code review | Checkout from the live-session page could charge while the clock was still running | Checkout requires the session to be stopped first, so the charged amount is frozen |
| 13 | Docs review (checking the locking table against code) | Extending a session locked only the session row, while new bookings lock the table row, so a simultaneous booking and extension could both pass | `extend()` now locks the table row first, then the session |

## 5. Known limitations

- No CI, no load testing, no cross-browser matrix (Chrome only); mobile layouts are responsive but were not tested on devices.
- Payments, tax (PB1) and receipts are simulated; nothing is sent to a gateway or a tax authority.
- Analytics are computed per request. That's fine for this data size (dashboard request ~300 ms server time, measured), but would need caching at real scale.
- Notifications are in-app only (database channel). Password-reset and verification emails go to the log driver locally.
