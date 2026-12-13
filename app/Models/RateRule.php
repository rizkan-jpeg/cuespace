<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Model;

class RateRule extends Model
{
    protected $fillable = [
        'table_type', 'label', 'hourly_rate', 'days', 'starts_at', 'ends_at',
        'priority', 'is_happy_hour', 'is_active',
    ];

    protected $casts = [
        'hourly_rate' => 'integer',
        'priority' => 'integer',
        'is_happy_hour' => 'boolean',
        'is_active' => 'boolean',
    ];

    /** Normalise to H:i:s so string comparison in PricingService is safe. */
    protected function startsAt(): Attribute
    {
        return Attribute::make(set: fn ($v) => self::time($v));
    }

    protected function endsAt(): Attribute
    {
        return Attribute::make(set: fn ($v) => self::time($v));
    }

    protected function days(): Attribute
    {
        return Attribute::make(
            get: fn ($v) => array_map('intval', json_decode($v ?? '[]', true)),
            set: fn ($v) => json_encode(array_values(array_unique(array_map('intval', (array) $v)))),
        );
    }

    private static function time(string $v): string
    {
        return strlen($v) === 5 ? $v.':00' : substr($v, 0, 8);
    }
}
