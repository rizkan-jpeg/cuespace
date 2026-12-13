<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Promo;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class PromoController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('admin/promos', [
            'promos' => Promo::withSum(['invoices as discount_given' => fn ($q) => $q->where('status', 'paid')], 'promo_discount')->latest()->get()
                ->map(fn ($p) => $p->toArray() + ['state' => $p->unavailableReason() ?? 'Active', 'discount_given' => (int) $p->discount_given]),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $promo = Promo::create($this->validated($request));
        AuditLog::record('promo.created', $promo);

        return back()->with('success', "Promo {$promo->code} created.");
    }

    public function update(Request $request, Promo $promo): RedirectResponse
    {
        $promo->update($this->validated($request, $promo));
        AuditLog::record('promo.updated', $promo, ['changes' => collect($promo->getChanges())->except('updated_at')]);

        return back()->with('success', "Promo {$promo->code} saved.");
    }

    private function validated(Request $request, ?Promo $promo = null): array
    {
        $request->merge(['code' => strtoupper((string) $request->input('code'))]);

        return $request->validate([
            'code' => ['required', 'string', 'max:24', 'regex:/^[A-Z0-9]+$/', Rule::unique('promos')->ignore($promo)],
            'name' => ['required', 'string', 'max:80'],
            'type' => ['required', Rule::in(['percent', 'fixed'])],
            'value' => ['required', 'integer', 'min:1', $request->input('type') === 'percent' ? 'max:100' : 'max:10000000'],
            'applies_to' => ['required', Rule::in(['all', 'table', 'fnb'])],
            'min_spend' => ['required', 'integer', 'min:0'],
            'max_discount' => ['nullable', 'integer', 'min:1'],
            'starts_at' => ['nullable', 'date'],
            'ends_at' => ['nullable', 'date', 'after:starts_at'],
            'usage_limit' => ['nullable', 'integer', 'min:1', ...($promo ? ['gte:'.$promo->used_count] : [])],
            'is_active' => ['boolean'],
        ]);
    }
}
