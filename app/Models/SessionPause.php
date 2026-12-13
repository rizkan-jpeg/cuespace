<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class SessionPause extends Model
{
    protected $fillable = ['play_session_id', 'paused_at', 'resumed_at', 'reason'];

    protected $casts = ['paused_at' => 'datetime', 'resumed_at' => 'datetime'];

    public function session(): BelongsTo
    {
        return $this->belongsTo(PlaySession::class, 'play_session_id');
    }
}
