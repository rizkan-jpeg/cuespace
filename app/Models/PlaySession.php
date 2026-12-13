<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Support\Carbon;

class PlaySession extends Model
{
    public const RUNNING = 'running';

    public const PAUSED = 'paused';

    public const ENDED = 'ended';

    protected $fillable = [
        'code', 'pool_table_id', 'reservation_id', 'customer_id', 'guest_name', 'opened_by', 'shift_id',
        'status', 'started_at', 'paused_at', 'paused_seconds', 'planned_minutes', 'ended_at',
        'billed_minutes', 'table_amount',
    ];

    protected $casts = [
        'started_at' => 'datetime', 'paused_at' => 'datetime', 'ended_at' => 'datetime',
        'paused_seconds' => 'integer', 'planned_minutes' => 'integer', 'billed_minutes' => 'integer',
        'table_amount' => 'integer',
    ];

    public function table(): BelongsTo
    {
        return $this->belongsTo(PoolTable::class, 'pool_table_id');
    }

    public function reservation(): BelongsTo
    {
        return $this->belongsTo(Reservation::class);
    }

    public function customer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'customer_id');
    }

    public function openedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'opened_by');
    }

    public function pauses(): HasMany
    {
        return $this->hasMany(SessionPause::class);
    }

    public function orders(): HasMany
    {
        return $this->hasMany(Order::class);
    }

    public function invoice(): HasOne
    {
        return $this->hasOne(Invoice::class)->where('type', 'session');
    }

    public function isActive(): bool
    {
        return in_array($this->status, [self::RUNNING, self::PAUSED], true);
    }

    /** Seconds actually played up to $at (pauses excluded). */
    public function playedSeconds(?Carbon $at = null): int
    {
        $end = $this->ended_at ?? ($this->status === self::PAUSED ? $this->paused_at : ($at ?? now()));

        return max(0, (int) $this->started_at->diffInSeconds($end, true) - $this->paused_seconds);
    }

    public function displayName(): string
    {
        return $this->customer?->name ?? $this->guest_name ?? 'Walk-in guest';
    }
}
