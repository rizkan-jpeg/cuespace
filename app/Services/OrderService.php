<?php

namespace App\Services;

use App\Enums\Role;
use App\Exceptions\BusinessRuleException;
use App\Models\Order;
use App\Models\Product;
use App\Models\StockMovement;
use App\Models\User;
use App\Notifications\CueNotification;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;

/**
 * F&B orders. Stock is taken the moment items are added (row-locked) and
 * returned when an item or order is cancelled, so stock never goes negative
 * and every change has a stock_movements row.
 */
class OrderService
{
    /** @param  array<int, array{product_id:int, quantity:int}>  $items */
    public function addItems(Order $order, array $items, ?User $actor = null): Order
    {
        if ($order->status !== Order::OPEN) {
            throw new BusinessRuleException('This order is closed and cannot be changed.', 'items');
        }

        return DB::transaction(function () use ($order, $items, $actor) {
            $lowAlerts = [];
            foreach ($this->mergeLines($items) as $productId => $qty) {
                $product = Product::whereKey($productId)->lockForUpdate()->first();
                if (! $product || ! $product->is_active) {
                    throw new BusinessRuleException('One of the items is no longer on the menu.', 'items');
                }
                if ($product->stock < $qty) {
                    throw new BusinessRuleException("Only {$product->stock} × {$product->name} left in stock.", 'items');
                }

                $wasLow = $product->isLow();
                $product->decrement('stock', $qty);
                $product->refresh();

                $existing = $order->items()->where('product_id', $product->id)->where('unit_price', $product->price)->first();
                if ($existing) {
                    $existing->update(['quantity' => $existing->quantity + $qty, 'line_total' => ($existing->quantity + $qty) * $product->price]);
                } else {
                    $order->items()->create([
                        'product_id' => $product->id, 'product_name' => $product->name, 'quantity' => $qty,
                        'unit_price' => $product->price, 'line_total' => $qty * $product->price,
                    ]);
                }

                $this->movement($product, 'sale', -$qty, $order, $actor);
                if (! $wasLow && $product->isLow()) {
                    $lowAlerts[] = $product;
                }
            }

            $this->recalculate($order);
            $this->alertLowStock($lowAlerts);

            return $order->fresh('items');
        });
    }

    public function removeItem(Order $order, int $itemId, ?User $actor = null): Order
    {
        if ($order->status !== Order::OPEN) {
            throw new BusinessRuleException('This order is closed and cannot be changed.', 'items');
        }

        return DB::transaction(function () use ($order, $itemId, $actor) {
            $item = $order->items()->whereKey($itemId)->firstOrFail();
            $product = Product::whereKey($item->product_id)->lockForUpdate()->first();
            $product->increment('stock', $item->quantity);
            $this->movement($product->refresh(), 'return', $item->quantity, $order, $actor, 'Item removed from order');
            $item->delete();
            $this->recalculate($order);

            return $order->fresh('items');
        });
    }

    public function cancel(Order $order, ?User $actor = null, string $note = 'Order cancelled'): void
    {
        if ($order->status !== Order::OPEN) {
            return;
        }

        DB::transaction(function () use ($order, $actor, $note) {
            foreach ($order->items as $item) {
                $product = Product::whereKey($item->product_id)->lockForUpdate()->first();
                $product->increment('stock', $item->quantity);
                $this->movement($product->refresh(), 'return', $item->quantity, $order, $actor, $note);
            }
            $order->update(['status' => Order::CANCELLED]);
        });
    }

    public function restock(Product $product, int $qty, string $type, ?User $actor, ?string $note = null): void
    {
        DB::transaction(function () use ($product, $qty, $type, $actor, $note) {
            $locked = Product::whereKey($product->id)->lockForUpdate()->first();
            if ($locked->stock + $qty < 0) {
                throw new BusinessRuleException("Adjustment would make {$locked->name} stock negative.", 'quantity');
            }
            $locked->increment('stock', $qty);
            $this->movement($locked->refresh(), $type, $qty, null, $actor, $note);
        });
    }

    private function recalculate(Order $order): void
    {
        $order->update(['subtotal' => (int) $order->items()->sum('line_total')]);
    }

    private function movement(Product $p, string $type, int $qty, ?Order $order, ?User $actor, ?string $note = null): void
    {
        StockMovement::create([
            'product_id' => $p->id, 'user_id' => $actor?->id, 'type' => $type, 'quantity' => $qty,
            'stock_after' => $p->stock, 'reference_type' => $order?->getMorphClass(), 'reference_id' => $order?->id,
            'note' => $note ?? ($order ? "Order {$order->code}" : null),
        ]);
    }

    /** @return array<int,int> product_id => qty */
    private function mergeLines(array $items): array
    {
        $out = [];
        foreach ($items as $line) {
            $qty = (int) ($line['quantity'] ?? 0);
            if ($qty < 1) {
                continue;
            }
            $out[(int) $line['product_id']] = ($out[(int) $line['product_id']] ?? 0) + $qty;
        }
        if (! $out) {
            throw new BusinessRuleException('Add at least one item.', 'items');
        }

        return $out;
    }

    /** @param  Product[]  $products */
    private function alertLowStock(array $products): void
    {
        if (! $products) {
            return;
        }
        $admins = User::whereIn('role', [Role::Admin->value, Role::Owner->value])->where('is_active', true)->get();
        foreach ($products as $p) {
            Notification::send($admins, new CueNotification('stock', 'Low stock: '.$p->name, "{$p->stock} left (threshold {$p->low_stock_threshold}).", '/admin/inventory'));
        }
    }
}
