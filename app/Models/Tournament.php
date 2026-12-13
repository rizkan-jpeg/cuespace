<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Tournament extends Model
{
    public const FORMATS = ['single_elimination', 'round_robin'];

    public const STATUSES = ['draft', 'registration', 'ongoing', 'completed', 'cancelled'];

    protected $fillable = [
        'name', 'slug', 'format', 'game', 'status', 'max_players', 'entry_fee', 'prize_pool', 'race_to',
        'registration_closes_at', 'starts_at', 'description', 'rules', 'champion_id',
    ];

    protected $casts = [
        'registration_closes_at' => 'datetime', 'starts_at' => 'datetime',
        'max_players' => 'integer', 'entry_fee' => 'integer', 'prize_pool' => 'integer', 'race_to' => 'integer',
    ];

    public function getRouteKeyName(): string
    {
        return 'slug';
    }

    public function registrations(): HasMany
    {
        return $this->hasMany(TournamentRegistration::class);
    }

    public function confirmedRegistrations(): HasMany
    {
        return $this->registrations()->where('status', 'confirmed');
    }

    public function matches(): HasMany
    {
        return $this->hasMany(TournamentMatch::class);
    }

    public function champion(): BelongsTo
    {
        return $this->belongsTo(User::class, 'champion_id');
    }

    public function isOpenForRegistration(): bool
    {
        return $this->status === 'registration' && $this->registration_closes_at->isFuture();
    }
}
