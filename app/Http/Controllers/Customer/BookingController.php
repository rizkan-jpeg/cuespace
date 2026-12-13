<?php

namespace App\Http\Controllers\Customer;

use App\Exceptions\BusinessRuleException;
use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Models\PoolTable;
use App\Models\Product;
use App\Models\ProductCategory;
use App\Models\Reservation;
use App\Services\AvailabilityService;
use App\Services\BillCalculator;
use App\Services\Code;
use App\Services\OrderService;
use App\Services\ReservationService;
use App\Support\Present;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class BookingController extends Controller
{
    public function __construct(private ReservationService $reservations, private AvailabilityService $availability, private OrderService $orders) {}

    public function index(Request $request): Response
    {
        $tab = $request->query('tab', 'upcoming');
        $q = $request->user()->reservations()->with('table');
        $q = match ($tab) {
            'past' => $q->whereIn('status', [Reservation::COMPLETED, Reservation::CHECKED_IN])->latest('starts_at'),
            'cancelled' => $q->whereIn('status', [Reservation::CANCELLED, Reservation::EXPIRED, Reservation::NO_SHOW])->latest('starts_at'),
            default => $q->whereIn('status', [Reservation::PENDING, Reservation::CONFIRMED])->where('ends_at', '>', now())->orderBy('starts_at'),
        };

        return Inertia::render('customer/bookings', [
            'tab' => $tab,
            'bookings' => $q->paginate(10)->withQueryString()->through(fn ($r) => Present::reservation($r)),
        ]);
    }

    public function create(Request $request): Response
    {
        $user = $request->user()->load('tier');
        $window = $user->tier?->booking_window_days ?? 7;
        $date = Carbon::parse($request->query('date', now()->toDateString()))->startOfDay();
        if ($date->lt(today()) || $date->gt(today()->addDays($window))) {
            $date = today();
        }
        [$open, $close] = $this->availability->openingWindow($date);

        return Inertia::render('customer/book', [
            'date' => $date->toDateString(),
            'window_days' => $window,
            'hours' => ['open' => $open->toIso8601String(), 'close' => $close->toIso8601String()],
            'tables' => PoolTable::where('is_active', true)->orderBy('code')->get()->map(fn ($t) => Present::table($t)),
            'busy' => $this->availability->dayTimeline($date),
            'rules' => ['min' => config('cuespace.min_duration'), 'max' => config('cuespace.max_duration'), 'step' => config('cuespace.slot_minutes'), 'lead' => config('cuespace.min_lead_minutes')],
            'tier' => $user->tier?->only(['name', 'table_discount_percent']),
        ]);
    }

    public function quote(Request $request): JsonResponse
    {
        $data = $this->validated($request);
        $table = PoolTable::findOrFail($data['pool_table_id']);
        $start = Carbon::parse($data['starts_at']);
        $quote = $this->reservations->quote($request->user()->load('tier'), $table, $start, (int) $data['duration_minutes']);
        try {
            $this->availability->assertBookable($table, $start, $start->copy()->addMinutes((int) $data['duration_minutes']));
            $quote['available'] = true;
        } catch (BusinessRuleException $e) {
            $quote['available'] = false;
            $quote['reason'] = $e->getMessage();
        }

        return response()->json($quote);
    }

    public function store(Request $request): RedirectResponse
    {
        $data = $this->validated($request) + $request->validate(['party_size' => ['required', 'integer', 'min:1', 'max:8'], 'notes' => ['nullable', 'string', 'max:200']]);
        $r = $this->reservations->create($request->user()->load('tier'), PoolTable::findOrFail($data['pool_table_id']),
            Carbon::parse($data['starts_at']), (int) $data['duration_minutes'], (int) $data['party_size'], $data['notes'] ?? null);

        return to_route('bookings.show', $r->code)->with('success', 'Table held for '.config('cuespace.payment_hold_minutes').' minutes. Complete payment to confirm.');
    }

    public function show(Request $request, Reservation $reservation): Response
    {
        $this->own($request, $reservation);
        $reservation->load(['table', 'orders.items', 'invoices']);
        $preorder = $reservation->orders->firstWhere('status', Order::OPEN);

        return Inertia::render('customer/booking-show', [
            'booking' => Present::reservation($reservation) + [
                'free_cancel_until' => $reservation->starts_at->copy()->subHours(config('cuespace.free_cancel_hours'))->toIso8601String(),
            ],
            'bill' => app(BillCalculator::class)->calculate($reservation->quoted_amount, 0, 0, $request->user()->load('tier')),
            'preorder' => $preorder ? Present::order($preorder) : null,
            'invoices' => $reservation->invoices->map(fn ($i) => Present::invoiceRow($i)),
            'menu' => in_array($reservation->status, [Reservation::CONFIRMED], true) ? $this->menu() : [],
            'payment_methods' => collect(config('cuespace.payment_methods'))->except('cash'),
        ]);
    }

    public function pay(Request $request, Reservation $reservation): RedirectResponse
    {
        $this->own($request, $reservation);
        $data = $request->validate(['method' => ['required', Rule::in(['qris_sim', 'card_sim', 'transfer_sim'])]]);
        $invoice = $this->reservations->pay($reservation, $data['method']);

        return back()->with('success', "Payment received (simulated). Booking confirmed · {$invoice->number}");
    }

    public function cancel(Request $request, Reservation $reservation): RedirectResponse
    {
        $this->own($request, $reservation);
        $data = $request->validate(['reason' => ['nullable', 'string', 'max:200']]);
        $this->reservations->cancel($reservation, $request->user(), 'customer', $data['reason'] ?? null);

        return back()->with('success', 'Booking cancelled. Any prepayment was refunded (simulated).');
    }

    public function preorder(Request $request, Reservation $reservation): RedirectResponse
    {
        $this->own($request, $reservation);
        if ($reservation->status !== Reservation::CONFIRMED) {
            throw new BusinessRuleException('Food can be pre-ordered once the booking is confirmed.', 'items');
        }
        $data = $request->validate(['items' => ['required', 'array', 'min:1', 'max:20'], 'items.*.product_id' => ['required', 'integer', 'exists:products,id'], 'items.*.quantity' => ['required', 'integer', 'min:1', 'max:10']]);
        $order = $reservation->orders()->where('status', Order::OPEN)->first() ?? Order::create([
            'code' => Code::make('ORD'), 'channel' => 'online', 'customer_id' => $request->user()->id,
            'reservation_id' => $reservation->id, 'created_by' => $request->user()->id, 'status' => Order::OPEN,
        ]);
        $this->orders->addItems($order, $data['items'], $request->user());

        return back()->with('success', 'Added to your pre-order. It is billed with your table at checkout.');
    }

    public function removePreorder(Request $request, Reservation $reservation, int $item): RedirectResponse
    {
        $this->own($request, $reservation);
        $order = $reservation->orders()->where('status', Order::OPEN)->firstOrFail();
        $this->orders->removeItem($order, $item, $request->user());

        return back()->with('success', 'Item removed.');
    }

    public static function menuFor(): array
    {
        return ProductCategory::orderBy('sort')->with(['products' => fn ($q) => $q->where('is_active', true)->orderBy('name')])->get()
            ->map(fn ($c) => ['id' => $c->id, 'name' => $c->name, 'products' => $c->products->map(fn (Product $p) => Present::product($p))])->all();
    }

    private function menu(): array
    {
        return self::menuFor();
    }

    private function validated(Request $request): array
    {
        return $request->validate([
            'pool_table_id' => ['required', 'integer', Rule::exists('pool_tables', 'id')->where('is_active', true)],
            'starts_at' => ['required', 'date'],
            'duration_minutes' => ['required', 'integer', 'min:'.config('cuespace.min_duration'), 'max:'.config('cuespace.max_duration')],
        ]);
    }

    private function own(Request $request, Reservation $reservation): void
    {
        abort_unless($reservation->user_id === $request->user()->id, 404);
    }
}
