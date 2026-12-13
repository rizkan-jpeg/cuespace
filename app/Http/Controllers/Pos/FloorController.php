<?php

namespace App\Http\Controllers\Pos;

use App\Http\Controllers\Controller;
use App\Models\Invoice;
use App\Models\PlaySession;
use App\Models\PoolTable;
use App\Models\Reservation;
use App\Services\PricingService;
use App\Support\Present;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class FloorController extends Controller
{
    public function index(Request $request, PricingService $pricing): Response
    {
        $sessions = PlaySession::with(['reservation', 'customer'])->whereIn('status', [PlaySession::RUNNING, PlaySession::PAUSED])->get()->keyBy('pool_table_id');

        return Inertia::render('pos/floor', [
            'tables' => PoolTable::orderBy('code')->get()->map(fn ($t) => Present::table($t, $sessions->get($t->id)) + [
                'rate' => $pricing->currentRate($t->type)->only(['label', 'hourly_rate', 'is_happy_hour']),
                'next_booking' => ($n = $t->reservations()->whereIn('status', [Reservation::CONFIRMED])->where('starts_at', '>', now())
                    ->whereDate('starts_at', today())->orderBy('starts_at')->first()) ? ['code' => $n->code, 'starts_at' => $n->starts_at->toIso8601String()] : null,
            ]),
            'arrivals' => Reservation::with(['table', 'user'])->where('status', Reservation::CONFIRMED)
                ->whereBetween('starts_at', [now()->subMinutes(config('cuespace.no_show_grace_minutes')), now()->endOfDay()])
                ->orderBy('starts_at')->get()->map(fn ($r) => Present::reservation($r) + ['can_check_in' => now()->gte($r->starts_at->copy()->subMinutes(30))]),
            'awaiting_payment' => PlaySession::with('table', 'customer')->where('status', PlaySession::ENDED)->doesntHave('invoice')
                ->where('ended_at', '>', now()->subDays(2))->latest('ended_at')->get()
                ->map(fn ($s) => ['code' => $s->code, 'table' => $s->table->code, 'name' => $s->displayName(), 'ended_at' => $s->ended_at->toIso8601String(), 'table_amount' => $s->table_amount]),
            'today' => [
                'revenue' => (int) Invoice::paid()->whereDate('paid_at', today())->sum('total'),
                'sessions' => PlaySession::whereDate('started_at', today())->count(),
                'invoices' => Invoice::paid()->whereDate('paid_at', today())->count(),
            ],
        ]);
    }

    public function invoices(Request $request): Response
    {
        $shift = $request->user()->openShift();
        $scope = $request->query('scope', $shift ? 'shift' : 'today');
        $q = Invoice::with('payments', 'cashier')->whereIn('type', ['session', 'counter'])
            ->when($scope === 'shift' && $shift, fn ($q) => $q->where('shift_id', $shift->id))
            ->when($scope === 'today' || ! $shift, fn ($q) => $q->whereDate('paid_at', today()))
            ->when($request->query('q'), fn ($q, $term) => $q->where(fn ($w) => $w->where('number', 'like', "%{$term}%")->orWhere('customer_name', 'like', "%{$term}%")))
            ->latest('paid_at');

        return Inertia::render('pos/invoices', [
            'invoices' => $q->paginate(20)->withQueryString()->through(fn ($i) => Present::invoiceRow($i)),
            'scope' => $scope, 'q' => $request->query('q', ''), 'has_shift' => (bool) $shift,
        ]);
    }
}
