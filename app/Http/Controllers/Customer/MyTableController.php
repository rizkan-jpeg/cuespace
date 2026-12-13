<?php

namespace App\Http\Controllers\Customer;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Models\PlaySession;
use App\Services\CheckoutService;
use App\Services\Code;
use App\Services\OrderService;
use App\Support\Present;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/** A member's live table: timer, running bill and ordering to the table. */
class MyTableController extends Controller
{
    public function __construct(private OrderService $orders, private CheckoutService $checkout) {}

    public function show(Request $request): Response
    {
        $s = $this->session($request);

        return Inertia::render('customer/my-table', [
            'session' => $s ? ['table' => ['code' => $s->table->code, 'name' => $s->table->name, 'type' => $s->table->type]] + Present::liveSession($s) : null,
            'orders' => $s ? $s->orders()->with('items')->where('status', '!=', Order::CANCELLED)->latest()->get()->map(fn ($o) => Present::order($o)) : [],
            'preview' => $s ? $this->checkout->preview($s) : null,
            'menu' => $s ? BookingController::menuFor() : [],
        ]);
    }

    public function order(Request $request): RedirectResponse
    {
        $s = $this->session($request) ?? abort(404);
        $data = $request->validate(['items' => ['required', 'array', 'min:1', 'max:20'], 'items.*.product_id' => ['required', 'integer', 'exists:products,id'], 'items.*.quantity' => ['required', 'integer', 'min:1', 'max:10']]);
        $order = $s->orders()->where('status', Order::OPEN)->where('channel', 'online')->first() ?? Order::create([
            'code' => Code::make('ORD'), 'channel' => 'online', 'customer_id' => $request->user()->id,
            'play_session_id' => $s->id, 'created_by' => $request->user()->id, 'status' => Order::OPEN,
        ]);
        $this->orders->addItems($order, $data['items'], $request->user());

        return back()->with('success', 'Order sent to the bar. It will be added to your bill.');
    }

    private function session(Request $request): ?PlaySession
    {
        return PlaySession::with(['table', 'reservation', 'customer.tier'])->where('customer_id', $request->user()->id)
            ->whereIn('status', [PlaySession::RUNNING, PlaySession::PAUSED])->first();
    }
}
