<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class MembershipTier extends Model
{
    protected $fillable = [
        'name', 'slug', 'min_points', 'table_discount_percent', 'fnb_discount_percent',
        'points_multiplier', 'booking_window_days', 'color', 'perks',
    ];

    protected $casts = ['points_multiplier' => 'float', 'min_points' => 'integer'];

    /** Perks are stored as one " · "-separated string and exposed as a list. */
    protected function perks(): Attribute
    {
        return Attribute::make(
            get: fn (?string $v) => $v ? array_values(array_filter(array_map('trim', explode(' · ', $v)))) : [],
            set: fn ($v) => is_array($v) ? implode(' · ', array_filter(array_map('trim', $v))) : $v,
        );
    }

    public function members(): HasMany
    {
        return $this->hasMany(User::class);
    }

    /** Highest tier a points total qualifies for. */
    public static function forPoints(int $lifetimePoints): ?self
    {
        return static::where('min_points', '<=', $lifetimePoints)->orderByDesc('min_points')->first();
    }
}
