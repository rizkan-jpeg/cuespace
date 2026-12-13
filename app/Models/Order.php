<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Order extends Model
{
    public const OPEN = 'open';

    public const BILLED = 'billed';

    public const CANCELLED = 'cancelled';

    protected $fillable = ['code', 'channel', 'customer_id', 'play_session_id', 'reservation_id', 'created_by', 'status', 'subtotal', 'notes'];

    protected $casts = ['subtotal' => 'integer'];

    public function items(): HasMany
    {
        return $this->hasMany(OrderItem::class);
    }

    public function session(): BelongsTo
    {
        return $this->belongsTo(PlaySession::class, 'play_session_id');
    }

    public function reservation(): BelongsTo
    {
        return $this->belongsTo(Reservation::class);
    }

    public function customer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'customer_id');
    }
}
