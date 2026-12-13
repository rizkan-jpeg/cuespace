<?php

namespace App\Http\Controllers\Pos;

use App\Exceptions\BusinessRuleException;
use App\Http\Controllers\Controller;
use App\Http\Controllers\Customer\BookingController;
use App\Models\Order;
use App\Models\PlaySession;
use App\Models\PoolTable;
use App\Models\Promo;
use App\Models\Reservation;
use App\Models\User;
use App\Services\CheckoutService;
use App\Services\Code;
use App\Services\OrderService;
use App\Services\SessionService;
use App\Support\Present;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class SessionController extends Controller
{
    public function __construct(private SessionService $sessions, private OrderService $orders, private CheckoutService $checkout) {}

    public function start(Request $request, PoolTable $table): RedirectResponse
    {
        $data = $request->validate([
            'customer_id' => ['nullable', 'integer', Rule::exists('users', 'id')->where('role', 'customer')],
            'guest_name' => ['nullable', 'string', 'max:60'],
            'planned_minutes' => ['required', 'integer', 'min:30', 'max:360'],
        ]);
        $s = $this->sessions->startWalkIn($table, $request->user(), isset($data['customer_id']) ? User::find($data['customer_id']) : null,
            $data['guest_name'] ?? null, (int) $data['planned_minutes']);

        return to_route('pos.sessions.show', $s->code)->with('success', "Table {$table->code} started.");
    }

    public function checkIn(Request $request, Reservation $reservation): RedirectResponse
    {
        $s = $this->sessions->checkIn($reservation, $request->user());

        return to_route('pos.sessions.show', $s->code)->with('success', "{$reservation->code} checked in.");
    }

    public function show(Request $request, PlaySession $session): Response
    {
        $session->load(['table', 'reservation', 'customer.tier', 'pauses', 'invoice']);
        $promo = $request->query('promo') ? Promo::where('code', strtoupper($request->query('promo')))->first() : null;

        return Inertia::render('pos/session', [
            'session' => Present::liveSession($session) + [
                'table' => Present::table($session->table),
                'customer' => $session->customer ? ['id' => $session->customer->id, 'name' => $session->customer->name, 'tier' => $session->customer->tier?->name, 'points' => $session->customer->loyalty_points] : null,
                'ended_at' => $session->ended_at?->toIso8601String(),
                'billed_minutes' => $session->billed_minutes,
                'pauses' => $session->pauses->map(fn ($p) => ['paused_at' => $p->paused_at->toIso8601String(), 'resumed_at' => $p->resumed_at?->toIso8601String(), 'reason' => $p->reason]),
                'invoice' => $session->invoice?->number,
                'prepaid' => $session->reservation?->prepaid_amount ?? 0,
            ],
            'orders' => $session->orders()->with('items')->where('status', '!=', Order::CANCELLED)->latest()->get()->map(fn ($o) => Present::order($o)),
            'preview' => $this->checkout->preview($session, $promo),
            'promo' => $promo?->only(['code', 'name']),
            'menu' => BookingController::menuFor(),
            'payment_methods' => config('cuespace.payment_methods'),
        ]);
    }

    public function pause(Request $request, PlaySession $session): RedirectResponse
    {
        $this->sessions->pause($session, $request->validate(['reason' => ['nullable', 'string', 'max:80']])['reason'] ?? null);

        return back()->with('success', 'Clock paused.');
    }

    public function resume(PlaySession $session): RedirectResponse
    {
        $this->sessions->resume($session);

        return back()->with('success', 'Clock resumed.');
    }

    public function extend(Request $request, PlaySession $session): RedirectResponse
    {
        $data = $request->validate(['minutes' => ['required', 'integer', 'min:15', 'max:180']]);
        $this->sessions->extend($session, (int) $data['minutes']);

        return back()->with('success', "Extended by {$data['minutes']} minutes.");
    }

    public function end(PlaySession $session): RedirectResponse
    {
        $this->sessions->end($session);

        return back()->with('success', 'Clock stopped. Table is free; settle the bill below.');
    }

    public function addItems(Request $request, PlaySession $session): RedirectResponse
    {
        abort_if($session->invoice()->exists(), 422, 'This session has already been paid.');
        $data = $request->validate(['items' => ['required', 'array', 'min:1', 'max:30'], 'items.*.product_id' => ['required', 'integer', 'exists:products,id'], 'items.*.quantity' => ['required', 'integer', 'min:1', 'max:20']]);
        $order = $session->orders()->where('status', Order::OPEN)->where('channel', 'pos')->first() ?? Order::create([
            'code' => Code::make('ORD'), 'channel' => 'pos', 'customer_id' => $session->customer_id,
            'play_session_id' => $session->id, 'created_by' => $request->user()->id, 'status' => Order::OPEN,
        ]);
        $this->orders->addItems($order, $data['items'], $request->user());

        return back()->with('success', 'Items added to the tab.');
    }

    public function removeItem(Request $request, Order $order, int $item): RedirectResponse
    {
        $this->orders->removeItem($order, $item, $request->user());

        return back()->with('success', 'Item removed and returned to stock.');
    }

    public function checkout(Request $request, PlaySession $session): RedirectResponse
    {
        $data = $request->validate([
            'promo_code' => ['nullable', 'string', 'max:24'],
            'payments' => ['present', 'array', 'max:6'],
            'payments.*.method' => ['required', Rule::in(array_keys(config('cuespace.payment_methods')))],
            'payments.*.amount' => ['required', 'integer', 'min:1'],
            'payments.*.tendered' => ['nullable', 'integer', 'min:0'],
            'payments.*.payer_label' => ['nullable', 'string', 'max:40'],
        ]);
        $promo = ! empty($data['promo_code']) ? (Promo::where('code', strtoupper($data['promo_code']))->first()
            ?? throw new BusinessRuleException('Promo code not found.', 'promo_code')) : null;
        $invoice = $this->checkout->checkoutSession($session, $request->user(), $promo, $data['payments']);

        return to_route('invoices.show', $invoice->number)->with('success', 'Payment complete.');
    }
}
