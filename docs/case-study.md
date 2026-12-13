# Case study: CueSpace

*Independent portfolio project, built with AI assistance. The venue, people and numbers are fictional.*

## The problem

Mid-size billiard halls in Indonesian cities typically run on a mix of WhatsApp bookings, a whiteboard of table times, a generic café POS and a spreadsheet at the end of the month. Each tool is fine alone. The trouble is in the gaps between them:

- A table booked on WhatsApp is given to a walk-in because the whiteboard wasn't updated.
- The cashier's timer and the price list disagree about happy hour, so the bill is negotiated at the counter.
- A deposit is recorded as revenue when it's paid and again when the bill is settled.
- Stock counts drift because a cancelled order never returned its items.
- The owner can't answer "which hours are actually busy?" without a day of spreadsheet work.

The brief for CueSpace: one system where **booking, playing, paying and reporting share the same rules**, for four roles (member, cashier, admin, owner), with a look that fits a members' club rather than a generic admin template.

## Approach

**1. Write the rules down before the screens.** Opening hours, slot grid, lead time, booking windows per tier, hold and cancellation windows, no-show grace, minimum billing, rounding, tax and the order discounts apply in. They went into `config/cuespace.php` and a set of services, each with a test before any UI used them.

**2. One price engine.** `PricingService` splits any time range across the rate rules minute by minute, so a session from 16:30 to 18:30 on a Friday is billed partly at happy hour and partly at prime. `BillCalculator` turns that plus F&B into a bill. The booking quote, the cashier's live estimate, the checkout and the PDF receipt all call the same two classes.

**3. Treat contended things as contended.** Tables, stock, sessions, bookings, promo codes and tournament brackets are all things two people can change at the same moment. Each write runs in a transaction that locks the row it's racing on, re-checks the rule under the lock, and only then writes.

**4. Make the seed data earn its keep.** Instead of inserting fake rows, the seeder *drives the real services* through about eight weeks of club life: bookings, walk-ins, pauses, food orders, split bills, voids, shifts, tournaments. If a rule is wrong, the seed fails or the integrity check afterwards does. It also gives the dashboards believable, internally consistent numbers.

**5. Design for the room.** Dark felt green, black, cream and brass, a serif display face and a mono face for money and clocks. The floor plan is one SVG reused by the landing page, booking page, POS and the drag-to-arrange editor, so every role looks at the same room.

## The hard parts

| Problem | What made it hard | How it was solved |
|---|---|---|
| Per-minute pricing across rate windows | Windows overlap (VIP prime vs happy hour), wrap past midnight, and pauses carve holes in the session | Walk the session minute by minute, pick the highest-priority active rule, group consecutive minutes into segments; pauses are subtracted from played time before billing |
| Deposits | A prepaid booking is money in the bank but not yet revenue; it can become revenue at checkout, be refunded, or be forfeited | Model it as a liability: `prepaid_credit` on the final invoice, refunded invoices excluded, forfeits recognised on no-show. `AnalyticsTest` pins all three paths |
| Extending a session | The next booking on that table may start soon | Extensions and planned times are checked against upcoming bookings under the table lock |
| Knockout brackets with odd player counts | 6 players don't fit a power of two | Pad to 8, give byes to the top seeds, link each match to its `next_match_id` and slot so a result moves the winner forward without searching |
| A production-only crash | The owner dashboard worked in dev and failed after `npm run build` | One page imported a component from another page, so Vite stopped treating that page as its own entry. Fixed by moving shared UI to `components/`, and guarded by a test |

## Results (measured locally)

- 59 automated tests, 856 assertions, all passing; type-check, lint and formatter clean.
- 44 pages across 5 roles pass an automated browser walk (no console errors, failed requests, overflow or broken text).
- Seeded database passes the integrity checks: no session without an invoice, no negative stock, stock ledger matches stock, no overlapping bookings or sessions.
- Owner dashboard request: about 300 ms server time on the seeded data (~2,800 invoices, ~2,100 sessions).

No users, revenue or production traffic: this is a portfolio project and it isn't deployed.

## What I'd do next

- Add a CI pipeline (tests, type-check, lint, build) on every push.
- Replace simulated payments with a real gateway's sandbox, including webhooks and idempotency keys.
- Cache or pre-aggregate analytics per day once data grows beyond a few hundred thousand invoices.
- Real-time floor updates (Laravel Reverb) instead of refresh-on-navigate.
- Accessibility audit with a screen reader, and device testing for the member pages on phones.

## AI assistance

The project was built with Claude Code from a detailed brief. The AI generated most of the code and documentation iteratively. Correctness was checked with the automated tests, the seeded-data integrity checks and the browser QA in [qa-report.md](qa-report.md), which is also where the bugs found along the way are listed.
