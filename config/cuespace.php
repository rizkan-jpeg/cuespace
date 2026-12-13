<?php

return [
    // Shows seeded demo accounts on the login screen. Turn off for anything public-facing with real users.
    'demo_mode' => (bool) env('CUESPACE_DEMO_MODE', false),

    // Venue opening hours (local time). close_hour 24 = midnight.
    'open_hour' => (int) env('CUESPACE_OPEN_HOUR', 10),
    'close_hour' => (int) env('CUESPACE_CLOSE_HOUR', 24),

    // Bookings
    'slot_minutes' => 30,
    'min_duration' => 60,
    'max_duration' => 240,
    'min_lead_minutes' => 30,
    'payment_hold_minutes' => 15,
    'free_cancel_hours' => 2,
    'no_show_grace_minutes' => 20,

    // Billing
    'minimum_billed_minutes' => 30,
    'rounding' => 500,            // totals rounded up to this many rupiah
    'tax_percent' => 10,          // simulated PB1 restaurant tax
    'points_per_rupiah' => 20000, // 1 point per Rp20.000 paid

    // Demo safety: payments are always simulated.
    'payment_methods' => [
        'cash' => 'Cash',
        'qris_sim' => 'QRIS (simulated)',
        'card_sim' => 'Card (simulated)',
        'transfer_sim' => 'Bank transfer (simulated)',
    ],
];
