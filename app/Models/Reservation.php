<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Reservation extends Model
{
    public const PENDING = 'pending_payment';

    public const CONFIRMED = 'confirmed';

    public const CHECKED_IN = 'checked_in';

    public const COMPLETED = 'completed';

    public const CANCELLED = 'cancelled';

    public const NO_SHOW = 'no_show';

    public const EXPIRED = 'expired';

    /** Statuses that occupy a table slot. */
    public const BLOCKING = [self::PENDING, self::CONFIRMED, self::CHECKED_IN];

    protected $fillable = [
        'code', 'user_id', 'pool_table_id', 'starts_at', 'ends_at', 'duration_minutes', 'party_size',
        'status', 'quoted_amount', 'discount_amount', 'prepaid_amount', 'hold_expires_at',
        'cancelled_at', 'cancel_reason', 'notes',
    ];

    protected $casts = [
        'starts_at' => 'datetime', 'ends_at' => 'datetime', 'hold_expires_at' => 'datetime',
        'cancelled_at' => 'datetime', 'quoted_amount' => 'integer', 'discount_amount' => 'integer',
        'prepaid_amount' => 'integer',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function table(): BelongsTo
    {
        return $this->belongsTo(PoolTable::class, 'pool_table_id');
    }

    public function orders(): HasMany
    {
        return $this->hasMany(Order::class);
    }

    public function session(): HasOne
    {
        return $this->hasOne(PlaySession::class);
    }

    public function invoices(): HasMany
    {
        return $this->hasMany(Invoice::class);
    }

    public function scopeBlocking(Builder $q): Builder
    {
        return $q->whereIn('status', self::BLOCKING)
            ->where(fn ($w) => $w->where('status', '!=', self::PENDING)->orWhere('hold_expires_at', '>', now()));
    }

    public function scopeOverlapping(Builder $q, \DateTimeInterface $start, \DateTimeInterface $end): Builder
    {
        return $q->where('starts_at', '<', $end)->where('ends_at', '>', $start);
    }

    public function isCancellable(): bool
    {
        return in_array($this->status, [self::PENDING, self::CONFIRMED], true) && $this->starts_at->isFuture();
    }
}
