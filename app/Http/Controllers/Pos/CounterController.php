<?php

namespace App\Http\Controllers\Pos;

use App\Exceptions\BusinessRuleException;
use App\Http\Controllers\Controller;
use App\Http\Controllers\Customer\BookingController;
use App\Models\Order;
use App\Models\Promo;
use App\Models\User;
use App\Services\CheckoutService;
use App\Services\Code;
use App\Services\OrderService;
use App\Services\ShiftService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/** Counter sale: food, drinks and gear without a table. */
class CounterController extends Controller
{
    public function create(): Response
    {
        return Inertia::render('pos/counter', [
            'menu' => BookingController::menuFor(),
            'payment_methods' => config('cuespace.payment_methods'),
            'tax_percent' => config('cuespace.tax_percent'),
        ]);
    }

    public function store(Request $request, OrderService $orders, CheckoutService $checkout, ShiftService $shifts): RedirectResponse
    {
        $data = $request->validate([
            'items' => ['required', 'array', 'min:1', 'max:30'],
            'items.*.product_id' => ['required', 'integer', 'exists:products,id'],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:20'],
            'customer_id' => ['nullable', 'integer', Rule::exists('users', 'id')->where('role', 'customer')],
            'promo_code' => ['nullable', 'string', 'max:24'],
            'payments' => ['required', 'array', 'min:1', 'max:6'],
            'payments.*.method' => ['required', Rule::in(array_keys(config('cuespace.payment_methods')))],
            'payments.*.amount' => ['required', 'integer', 'min:1'],
            'payments.*.tendered' => ['nullable', 'integer'],
            'payments.*.payer_label' => ['nullable', 'string', 'max:40'],
        ]);
        $shifts->requireOpen($request->user());
        $promo = ! empty($data['promo_code']) ? (Promo::where('code', strtoupper($data['promo_code']))->first() ?? throw new BusinessRuleException('Promo code not found.', 'promo_code')) : null;
        $customer = isset($data['customer_id']) ? User::with('tier')->find($data['customer_id']) : null;

        $invoice = DB::transaction(function () use ($data, $request, $orders, $checkout, $promo, $customer) {
            $order = Order::create(['code' => Code::make('ORD'), 'channel' => 'pos', 'customer_id' => $customer?->id, 'created_by' => $request->user()->id, 'status' => Order::OPEN]);
            $orders->addItems($order, $data['items'], $request->user());

            return $checkout->checkoutCounter($order, $request->user(), $customer, $promo, $data['payments']);
        });

        return to_route('invoices.show', $invoice->number)->with('success', 'Counter sale complete.');
    }
}
