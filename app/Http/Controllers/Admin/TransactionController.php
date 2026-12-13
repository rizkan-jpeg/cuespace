<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Invoice;
use App\Services\CheckoutService;
use App\Support\Present;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class TransactionController extends Controller
{
    public function index(Request $request): Response
    {
        $f = $request->only(['q', 'type', 'status', 'method', 'from', 'to']);
        $base = Invoice::query()
            ->when($f['q'] ?? null, fn ($q, $t) => $q->where(fn ($w) => $w->where('number', 'like', "%{$t}%")->orWhere('customer_name', 'like', "%{$t}%")))
            ->when($f['type'] ?? null, fn ($q, $v) => $q->where('type', $v))
            ->when($f['status'] ?? null, fn ($q, $v) => $q->where('status', $v))
            ->when($f['method'] ?? null, fn ($q, $v) => $q->whereHas('payments', fn ($p) => $p->where('method', $v)))
            ->when($f['from'] ?? null, fn ($q, $d) => $q->where('paid_at', '>=', $d))
            ->when($f['to'] ?? null, fn ($q, $d) => $q->where('paid_at', '<=', $d.' 23:59:59'));

        return Inertia::render('admin/transactions', [
            'invoices' => (clone $base)->with(['payments', 'cashier'])->latest('paid_at')->paginate(20)->withQueryString()->through(fn ($i) => Present::invoiceRow($i)),
            'totals' => ['count' => (clone $base)->count(), 'paid' => (int) (clone $base)->where('status', 'paid')->sum('total')],
            'filters' => $f,
            'methods' => config('cuespace.payment_methods'),
            'can_void' => $request->user()->role->value === 'owner' || $request->user()->role->value === 'admin',
        ]);
    }

    public function void(Request $request, Invoice $invoice, CheckoutService $checkout): RedirectResponse
    {
        $data = $request->validate(['reason' => ['required', 'string', 'min:5', 'max:200']]);
        $checkout->void($invoice, $request->user(), $data['reason']);

        return back()->with('success', "{$invoice->number} voided. Points and promo usage were reversed.");
    }
}
