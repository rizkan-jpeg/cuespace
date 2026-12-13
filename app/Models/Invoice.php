<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Invoice extends Model
{
    public const TYPES = ['session', 'reservation_prepay', 'tournament_entry', 'counter'];

    protected $fillable = [
        'number', 'type', 'customer_id', 'cashier_id', 'shift_id', 'play_session_id', 'reservation_id', 'promo_id',
        'customer_name', 'table_amount', 'fnb_amount', 'other_amount', 'subtotal', 'member_discount',
        'promo_discount', 'prepaid_credit', 'tax_amount', 'total', 'status', 'points_earned', 'lines',
        'paid_at', 'voided_at', 'void_reason',
    ];

    protected $casts = [
        'lines' => 'array', 'paid_at' => 'datetime', 'voided_at' => 'datetime',
        'table_amount' => 'integer', 'fnb_amount' => 'integer', 'other_amount' => 'integer', 'subtotal' => 'integer',
        'member_discount' => 'integer', 'promo_discount' => 'integer', 'prepaid_credit' => 'integer',
        'tax_amount' => 'integer', 'total' => 'integer', 'points_earned' => 'integer',
    ];

    public function customer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'customer_id');
    }

    public function cashier(): BelongsTo
    {
        return $this->belongsTo(User::class, 'cashier_id');
    }

    public function shift(): BelongsTo
    {
        return $this->belongsTo(Shift::class);
    }

    public function session(): BelongsTo
    {
        return $this->belongsTo(PlaySession::class, 'play_session_id');
    }

    public function reservation(): BelongsTo
    {
        return $this->belongsTo(Reservation::class);
    }

    public function promo(): BelongsTo
    {
        return $this->belongsTo(Promo::class);
    }

    public function payments(): HasMany
    {
        return $this->hasMany(Payment::class);
    }

    public function scopePaid(Builder $q): Builder
    {
        return $q->where('status', 'paid');
    }

    public function scopePaidBetween(Builder $q, \DateTimeInterface $from, \DateTimeInterface $to): Builder
    {
        return $q->paid()->whereBetween('paid_at', [$from, $to]);
    }
}
