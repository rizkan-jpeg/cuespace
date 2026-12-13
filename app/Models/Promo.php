<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

class Promo extends Model
{
    protected $fillable = [
        'code', 'name', 'type', 'value', 'applies_to', 'min_spend', 'max_discount',
        'starts_at', 'ends_at', 'usage_limit', 'used_count', 'is_active',
    ];

    protected $casts = [
        'starts_at' => 'datetime', 'ends_at' => 'datetime', 'is_active' => 'boolean',
        'value' => 'integer', 'min_spend' => 'integer', 'max_discount' => 'integer',
        'usage_limit' => 'integer', 'used_count' => 'integer',
    ];

    public function invoices(): HasMany
    {
        return $this->hasMany(Invoice::class);
    }

    /** Reason the promo cannot be used now, or null when usable. */
    public function unavailableReason(?\DateTimeInterface $at = null): ?string
    {
        $at = $at ? Carbon::instance($at) : now();

        return match (true) {
            ! $this->is_active => 'This promo is inactive.',
            $this->starts_at && $at->lt($this->starts_at) => 'This promo has not started yet.',
            $this->ends_at && $at->gt($this->ends_at) => 'This promo has expired.',
            $this->usage_limit !== null && $this->used_count >= $this->usage_limit => 'This promo has reached its usage limit.',
            default => null,
        };
    }
}
