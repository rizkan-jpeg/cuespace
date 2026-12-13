<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class PoolTable extends Model
{
    public const TYPES = ['regular', 'vip'];

    public const STATUSES = ['available', 'occupied', 'maintenance'];

    protected $fillable = [
        'code', 'name', 'type', 'zone', 'status', 'capacity', 'cloth_color',
        'pos_x', 'pos_y', 'rotation', 'is_active', 'notes',
    ];

    protected $casts = ['is_active' => 'boolean'];

    public function reservations(): HasMany
    {
        return $this->hasMany(Reservation::class);
    }

    public function sessions(): HasMany
    {
        return $this->hasMany(PlaySession::class);
    }

    public function activeSession(): HasOne
    {
        return $this->hasOne(PlaySession::class)->whereIn('status', [PlaySession::RUNNING, PlaySession::PAUSED])->latestOfMany('started_at');
    }

    public function scopeBookable(Builder $q): Builder
    {
        return $q->where('is_active', true)->where('status', '!=', 'maintenance');
    }
}
