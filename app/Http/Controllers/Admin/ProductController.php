<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Product;
use App\Models\ProductCategory;
use App\Support\Present;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class ProductController extends Controller
{
    public function index(Request $request): Response
    {
        $q = Product::with('category')
            ->when($request->query('q'), fn ($q, $t) => $q->where(fn ($w) => $w->where('name', 'like', "%{$t}%")->orWhere('sku', 'like', "%{$t}%")))
            ->when($request->query('category'), fn ($q, $c) => $q->where('product_category_id', $c))
            ->orderBy('product_category_id')->orderBy('name');

        return Inertia::render('admin/products', [
            'products' => $q->paginate(20)->withQueryString()->through(fn ($p) => Present::product($p)),
            'categories' => ProductCategory::orderBy('sort')->get(['id', 'name']),
            'filters' => $request->only(['q', 'category']),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $data = $this->validated($request);
        $product = Product::create($data + ['stock' => 0]);
        AuditLog::record('product.created', $product);

        return back()->with('success', "{$product->name} added. Receive stock from Inventory.");
    }

    /** POST (not PUT) so multipart image upload works through Inertia. */
    public function update(Request $request, Product $product): RedirectResponse
    {
        $data = $this->validated($request, $product);
        if (isset($data['image_url']) && $product->image_url && str_starts_with($product->image_url, '/storage/products/')) {
            Storage::disk('public')->delete(substr($product->image_url, strlen('/storage/')));
        }
        $product->update($data);
        AuditLog::record('product.updated', $product, ['changes' => collect($product->getChanges())->except('updated_at')]);

        return back()->with('success', "{$product->name} saved.");
    }

    private function validated(Request $request, ?Product $product = null): array
    {
        $data = $request->validate([
            'product_category_id' => ['required', 'exists:product_categories,id'],
            'sku' => ['required', 'string', 'max:16', 'regex:/^[A-Z0-9\-]+$/', Rule::unique('products')->ignore($product)],
            'name' => ['required', 'string', 'max:80'],
            'description' => ['nullable', 'string', 'max:300'],
            'price' => ['required', 'integer', 'min:0', 'max:10000000'],
            'cost' => ['required', 'integer', 'min:0', 'lte:price'],
            'low_stock_threshold' => ['required', 'integer', 'min:0', 'max:1000'],
            'is_active' => ['boolean'],
            // Images: real raster types only, size-capped, stored under a random name (never the client filename).
            'image' => ['nullable', 'file', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048', 'dimensions:max_width=4000,max_height=4000'],
        ]);
        if ($request->hasFile('image')) {
            $data['image_url'] = '/storage/'.$request->file('image')->store('products', 'public');
        }
        unset($data['image']);

        return $data;
    }
}
