# Data model

21 Eloquent models over 21 domain tables, plus Laravel's own tables (sessions, cache, jobs, migrations). All money columns are integer rupiah. All timestamps are stored in `Asia/Jakarta`. Row counts in the last column come from the seeded demo database at the time of writing.

```mermaid
erDiagram
    MEMBERSHIP_TIERS ||--o{ USERS : "tier"
    USERS ||--o{ RESERVATIONS : books
    USERS ||--o{ PLAY_SESSIONS : "plays (customer)"
    USERS ||--o{ SHIFTS : "works (cashier)"
    USERS ||--o{ LOYALTY_TRANSACTIONS : earns
    USERS ||--o{ AUDIT_LOGS : performs
    POOL_TABLES ||--o{ RESERVATIONS : "booked as"
    POOL_TABLES ||--o{ PLAY_SESSIONS : "played on"
    RESERVATIONS |o--o| PLAY_SESSIONS : "checked in as"
    PLAY_SESSIONS ||--o{ SESSION_PAUSES : has
    SHIFTS ||--o{ PLAY_SESSIONS : opened
    SHIFTS ||--o{ INVOICES : settles
    PLAY_SESSIONS ||--o{ ORDERS : "tab"
    RESERVATIONS ||--o{ ORDERS : "pre-order"
    ORDERS ||--|{ ORDER_ITEMS : contains
    PRODUCT_CATEGORIES ||--o{ PRODUCTS : groups
    PRODUCTS ||--o{ ORDER_ITEMS : "sold as"
    PRODUCTS ||--o{ STOCK_MOVEMENTS : ledger
    PLAY_SESSIONS |o--o{ INVOICES : billed
    RESERVATIONS |o--o{ INVOICES : "deposit / refund"
    PROMOS |o--o{ INVOICES : discounts
    INVOICES ||--|{ PAYMENTS : "paid by"
    TOURNAMENTS ||--o{ TOURNAMENT_REGISTRATIONS : entries
    USERS ||--o{ TOURNAMENT_REGISTRATIONS : enters
    INVOICES |o--o| TOURNAMENT_REGISTRATIONS : "entry fee"
    TOURNAMENTS ||--o{ TOURNAMENT_MATCHES : bracket
    TOURNAMENT_MATCHES |o--o| TOURNAMENT_MATCHES : "winner advances to"
    RATE_RULES }o--o{ POOL_TABLES : "prices (by table type)"

    USERS {
        bigint id PK
        string role "customer|cashier|admin|owner"
        bigint membership_tier_id FK
        int loyalty_points "spendable"
        int lifetime_points "drives tier"
        bool is_active
    }
    POOL_TABLES {
        bigint id PK
        string code "R01..V03"
        string type "regular|vip"
        string status "available|occupied|maintenance"
        int pos_x "floor plan"
        int pos_y
    }
    RATE_RULES {
        bigint id PK
        string table_type
        int hourly_rate
        string days "ISO weekdays"
        time starts_at
        time ends_at "may wrap past midnight"
        int priority
    }
    RESERVATIONS {
        bigint id PK
        string code UK
        datetime starts_at
        datetime ends_at
        string status "pending|confirmed|checked_in|completed|cancelled|expired|no_show"
        int quoted_amount
        int prepaid_amount
        datetime hold_expires_at
    }
    PLAY_SESSIONS {
        bigint id PK
        string code UK
        string status "running|paused|ended"
        datetime started_at
        int paused_seconds
        int planned_minutes
        int billed_minutes "frozen at stop"
        int table_amount
    }
    INVOICES {
        bigint id PK
        string number UK
        string type "session|counter|reservation_prepay|tournament_entry"
        int subtotal
        int member_discount
        int promo_discount
        int tax_amount
        int prepaid_credit
        int total
        string status "paid|void|refunded"
        json lines
    }
    PAYMENTS {
        bigint id PK
        string method "cash|qris_sim|card_sim|transfer_sim"
        int amount
        int tendered
        int change_due
    }
    PRODUCTS {
        bigint id PK
        string sku UK
        int price
        int cost
        int stock
        int low_stock_threshold
    }
    STOCK_MOVEMENTS {
        bigint id PK
        string type "sale|return|restock|adjustment"
        int quantity "signed"
        int stock_after
    }
    TOURNAMENT_MATCHES {
        bigint id PK
        int round
        int position
        int score1
        int score2
        bigint next_match_id FK
        int next_slot "1 or 2"
        string status "pending|ready|bye|completed"
    }
```

## Table notes

| Table | Seeded rows | Notes |
|---|---:|---|
| `users` | 51 | One table for every role; `role` is an enum-backed string. Staff and members share auth |
| `membership_tiers` | 4 | Classic / Silver / Gold / Black: discounts, point multiplier, booking window |
| `pool_tables` | 10 | 7 regular, 3 VIP rooms; position and rotation drive the SVG floor plan |
| `rate_rules` | 6 | Highest-priority active rule wins for each minute; equal start and end means all day |
| `reservations` | 632 | Unique `code` used in URLs (no sequential ids exposed to members) |
| `play_sessions` | 2,161 | `billed_minutes` and `table_amount` are written once, when the clock stops |
| `session_pauses` | 287 | History of every pause; `paused_seconds` on the session is the running sum |
| `orders` / `order_items` | 1,764 / 4,326 | Item name and unit price are copied at sale time, so later price edits don't rewrite history |
| `products` | 19 | `stock` is a cache of the ledger; tests assert it always equals `SUM(stock_movements.quantity)` |
| `stock_movements` | 4,580 | Signed quantities with `stock_after`; polymorphic reference to the order or adjustment |
| `invoices` | 2,807 | `lines` (JSON) is the receipt snapshot used by the page and the PDF |
| `payments` | 3,052 | Several per invoice for split bills |
| `promos` | 4 | Percent or fixed, for table time / F&B / both; min spend, cap, usage limit |
| `loyalty_transactions` | 1,122 | Points ledger with `balance_after`; voids add a negative row |
| `shifts` | 113 | Opening float, expected vs counted cash, variance |
| `tournaments` / `_registrations` / `_matches` | 4 / 22 / 17 | Matches link to the next match and slot, so a result advances the winner without searching |
| `notifications` | 1,864 | Laravel database notifications (`CueNotification`) |
| `audit_logs` | 8,119 | Who did what to which subject, with properties and IP |

## Indexing and integrity

- Foreign keys on every relation above (SQLite enforces them locally; the same migrations run on MySQL).
- Unique: `users.email`, `pool_tables.code`, `reservations.code`, `play_sessions.code`, `orders.code`, `invoices.number`, `products.sku`, `product_categories.slug`, `promos.code`, `membership_tiers.slug`, `tournaments.slug`, and `(tournament_id, user_id)` on registrations, so a player can enter a tournament only once.
- Overlap rules (no two bookings or sessions on one table at once) are enforced in services under a row lock on the table, not by a database constraint. A portable exclusion constraint doesn't exist across SQLite and MySQL.
