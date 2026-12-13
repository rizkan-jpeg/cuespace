<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Product;
use App\Models\StockMovement;
use App\Services\OrderService;
use App\Support\Present;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class InventoryController extends Controller
{
    public function index(Request $request): Response
    {
        return Inertia::render('admin/inventory', [
            'products' => Product::with('category')->orderByRaw('CASE WHEN stock <= low_stock_threshold THEN 0 ELSE 1 END')->orderBy('name')->get()
                ->map(fn ($p) => Present::product($p) + ['stock_value' => $p->stock * $p->cost]),
            'movements' => StockMovement::with(['product:id,name,sku', 'user:id,name'])
                ->when($request->query('type'), fn ($q, $t) => $q->where('type', $t))
                ->latest('created_at')->paginate(25)->withQueryString()
                ->through(fn ($m) => ['id' => $m->id, 'product' => $m->product->name, 'sku' => $m->product->sku, 'type' => $m->type, 'quantity' => $m->quantity,
                    'stock_after' => $m->stock_after, 'note' => $m->note, 'user' => $m->user?->name, 'at' => $m->created_at->toIso8601String()]),
            'type' => $request->query('type'),
        ]);
    }

    public function store(Request $request, Product $product, OrderService $orders): RedirectResponse
    {
        $data = $request->validate([
            'type' => ['required', Rule::in(['restock', 'adjustment'])],
            'quantity' => ['required', 'integer', 'not_in:0', 'min:-1000', 'max:5000'],
            'note' => ['required_if:type,adjustment', 'nullable', 'string', 'max:160'],
        ]);
        if ($data['type'] === 'restock' && $data['quantity'] < 0) {
            return back()->withErrors(['quantity' => 'A restock must add stock. Use an adjustment to remove it.']);
        }
        $orders->restock($product, (int) $data['quantity'], $data['type'], $request->user(), $data['note'] ?? null);

        return back()->with('success', "{$product->name}: stock updated.");
    }
}
