<?php

namespace App\Support;

use App\Models\Invoice;
use App\Models\Order;
use App\Models\PlaySession;
use App\Models\PoolTable;
use App\Models\Product;
use App\Models\Reservation;
use App\Models\Tournament;
use App\Services\AvailabilityService;
use App\Services\TournamentService;

/** Shapes models into the props React pages expect. Keeps controllers thin. */
final class Present
{
    public static function table(PoolTable $t, ?PlaySession $s = null): array
    {
        return [
            'id' => $t->id, 'code' => $t->code, 'name' => $t->name, 'type' => $t->type, 'zone' => $t->zone,
            'status' => $t->status, 'capacity' => $t->capacity, 'x' => $t->pos_x, 'y' => $t->pos_y, 'rotation' => $t->rotation,
            'is_active' => $t->is_active, 'notes' => $t->notes, 'cloth_color' => $t->cloth_color,
            'session' => $s ? self::liveSession($s) : null,
        ];
    }

    public static function liveSession(PlaySession $s): array
    {
        $expected = app(AvailabilityService::class)->sessionExpectedEnd($s);

        return [
            'id' => $s->id, 'code' => $s->code, 'status' => $s->status, 'name' => $s->displayName(),
            'is_member' => $s->customer_id !== null, 'reservation_code' => $s->reservation?->code,
            'started_at' => $s->started_at->toIso8601String(), 'paused_at' => $s->paused_at?->toIso8601String(),
            'paused_seconds' => $s->paused_seconds, 'planned_minutes' => $s->planned_minutes,
            'expected_end' => $expected->toIso8601String(), 'overdue' => $s->status === PlaySession::RUNNING && $expected->lte(now()),
        ];
    }

    public static function reservation(Reservation $r): array
    {
        return [
            'id' => $r->id, 'code' => $r->code, 'status' => $r->status,
            'starts_at' => $r->starts_at->toIso8601String(), 'ends_at' => $r->ends_at->toIso8601String(),
            'duration_minutes' => $r->duration_minutes, 'party_size' => $r->party_size,
            'quoted_amount' => $r->quoted_amount, 'discount_amount' => $r->discount_amount, 'prepaid_amount' => $r->prepaid_amount,
            'hold_expires_at' => $r->hold_expires_at?->toIso8601String(), 'cancel_reason' => $r->cancel_reason, 'notes' => $r->notes,
            'can_cancel' => $r->isCancellable(),
            'table' => $r->relationLoaded('table') ? ['code' => $r->table->code, 'name' => $r->table->name, 'type' => $r->table->type] : null,
            'customer' => $r->relationLoaded('user') ? ['id' => $r->user->id, 'name' => $r->user->name, 'email' => $r->user->email] : null,
            'created_at' => $r->created_at->toIso8601String(),
        ];
    }

    public static function order(Order $o): array
    {
        return [
            'id' => $o->id, 'code' => $o->code, 'channel' => $o->channel, 'status' => $o->status, 'subtotal' => $o->subtotal,
            'created_at' => $o->created_at->toIso8601String(),
            'items' => $o->items->map(fn ($i) => ['id' => $i->id, 'name' => $i->product_name, 'quantity' => $i->quantity, 'unit_price' => $i->unit_price, 'line_total' => $i->line_total])->all(),
        ];
    }

    public static function product(Product $p): array
    {
        return [
            'id' => $p->id, 'sku' => $p->sku, 'name' => $p->name, 'description' => $p->description, 'price' => $p->price,
            'cost' => $p->cost, 'stock' => $p->stock, 'low_stock_threshold' => $p->low_stock_threshold, 'is_active' => $p->is_active,
            'image_url' => $p->image_url, 'category_id' => $p->product_category_id, 'category' => $p->category?->name, 'is_low' => $p->isLow(),
        ];
    }

    public static function invoiceRow(Invoice $i): array
    {
        return [
            'id' => $i->id, 'number' => $i->number, 'type' => $i->type, 'status' => $i->status, 'customer_name' => $i->customer_name,
            'cashier' => $i->cashier?->name, 'total' => $i->total, 'table_amount' => $i->table_amount, 'fnb_amount' => $i->fnb_amount,
            'paid_at' => $i->paid_at?->toIso8601String(), 'methods' => $i->relationLoaded('payments') ? $i->payments->pluck('method')->unique()->values() : [],
        ];
    }

    public static function invoice(Invoice $i): array
    {
        return self::invoiceRow($i) + [
            'lines' => $i->lines ?? [], 'subtotal' => $i->subtotal, 'other_amount' => $i->other_amount,
            'member_discount' => $i->member_discount, 'promo_discount' => $i->promo_discount, 'promo' => $i->promo?->code,
            'prepaid_credit' => $i->prepaid_credit, 'tax_amount' => $i->tax_amount, 'points_earned' => $i->points_earned,
            'void_reason' => $i->void_reason, 'voided_at' => $i->voided_at?->toIso8601String(),
            'session' => $i->session ? ['code' => $i->session->code, 'table' => $i->session->table->code, 'minutes' => $i->session->billed_minutes,
                'started_at' => $i->session->started_at->toIso8601String(), 'ended_at' => $i->session->ended_at?->toIso8601String()] : null,
            'reservation' => $i->reservation?->code,
            'payments' => $i->payments->map(fn ($p) => ['method' => $p->method, 'label' => config("cuespace.payment_methods.{$p->method}"), 'amount' => $p->amount,
                'tendered' => $p->tendered, 'change_due' => $p->change_due, 'payer_label' => $p->payer_label, 'reference' => $p->reference])->all(),
        ];
    }

    public static function tournamentCard(Tournament $t): array
    {
        return [
            'id' => $t->id, 'slug' => $t->slug, 'name' => $t->name, 'format' => $t->format, 'game' => $t->game, 'status' => $t->status,
            'max_players' => $t->max_players, 'entry_fee' => $t->entry_fee, 'prize_pool' => $t->prize_pool, 'race_to' => $t->race_to,
            'registration_closes_at' => $t->registration_closes_at->toIso8601String(), 'starts_at' => $t->starts_at->toIso8601String(),
            'registered' => $t->confirmed_registrations_count ?? $t->confirmedRegistrations()->count(),
            'description' => $t->description, 'champion' => $t->champion?->name,
        ];
    }

    /** Bracket / schedule payload used by both the public page and the admin manager. */
    public static function tournamentDetail(Tournament $t): array
    {
        $t->load(['matches.player1:id,name', 'matches.player2:id,name', 'matches.table:id,code', 'confirmedRegistrations.user:id,name']);

        return self::tournamentCard($t) + [
            'rules' => $t->rules,
            'players' => $t->confirmedRegistrations->sortBy('seed')->map(fn ($r) => ['user_id' => $r->user_id, 'name' => $r->user->name, 'seed' => $r->seed])->values(),
            'matches' => $t->matches->sortBy([['round', 'asc'], ['position', 'asc']])->map(fn ($m) => [
                'id' => $m->id, 'round' => $m->round, 'position' => $m->position, 'status' => $m->status,
                'player1' => $m->player1?->only(['id', 'name']), 'player2' => $m->player2?->only(['id', 'name']),
                'score1' => $m->score1, 'score2' => $m->score2, 'winner_id' => $m->winner_id, 'table' => $m->table?->code,
            ])->values(),
            'standings' => $t->format === 'round_robin' ? app(TournamentService::class)->standings($t) : [],
        ];
    }
}
