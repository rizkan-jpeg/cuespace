<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Payment extends Model
{
    public const METHODS = ['cash', 'qris_sim', 'card_sim', 'transfer_sim'];

    protected $fillable = ['invoice_id', 'method', 'amount', 'tendered', 'change_due', 'payer_label', 'reference'];

    protected $casts = ['amount' => 'integer', 'tendered' => 'integer', 'change_due' => 'integer'];

    public function invoice(): BelongsTo
    {
        return $this->belongsTo(Invoice::class);
    }
}
