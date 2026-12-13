<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class TournamentMatch extends Model
{
    protected $fillable = [
        'tournament_id', 'round', 'position', 'player1_id', 'player2_id', 'score1', 'score2', 'winner_id',
        'pool_table_id', 'next_match_id', 'next_slot', 'status', 'completed_at',
    ];

    protected $casts = ['completed_at' => 'datetime'];

    public function tournament(): BelongsTo
    {
        return $this->belongsTo(Tournament::class);
    }

    public function player1(): BelongsTo
    {
        return $this->belongsTo(User::class, 'player1_id');
    }

    public function player2(): BelongsTo
    {
        return $this->belongsTo(User::class, 'player2_id');
    }

    public function winner(): BelongsTo
    {
        return $this->belongsTo(User::class, 'winner_id');
    }

    public function table(): BelongsTo
    {
        return $this->belongsTo(PoolTable::class, 'pool_table_id');
    }
}
