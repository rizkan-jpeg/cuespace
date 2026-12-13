<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Product extends Model
{
    protected $fillable = [
        'product_category_id', 'sku', 'name', 'description', 'price', 'cost',
        'stock', 'low_stock_threshold', 'image_url', 'is_active',
    ];

    protected $casts = ['is_active' => 'boolean', 'price' => 'integer', 'cost' => 'integer', 'stock' => 'integer'];

    public function category(): BelongsTo
    {
        return $this->belongsTo(ProductCategory::class, 'product_category_id');
    }

    public function movements(): HasMany
    {
        return $this->hasMany(StockMovement::class);
    }

    public function scopeLowStock(Builder $q): Builder
    {
        return $q->whereColumn('stock', '<=', 'low_stock_threshold');
    }

    public function isLow(): bool
    {
        return $this->stock <= $this->low_stock_threshold;
    }
}
