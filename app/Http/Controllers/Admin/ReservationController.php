<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\PoolTable;
use App\Models\Reservation;
use App\Services\ReservationService;
use App\Support\Present;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ReservationController extends Controller
{
    public function index(Request $request): Response
    {
        $f = $request->only(['q', 'status', 'table', 'from', 'to', 'sort', 'dir']);
        $sort = in_array($f['sort'] ?? '', ['starts_at', 'created_at', 'quoted_amount'], true) ? $f['sort'] : 'starts_at';
        $q = Reservation::with(['table', 'user'])
            ->when($f['q'] ?? null, fn ($q, $t) => $q->where(fn ($w) => $w->where('code', 'like', "%{$t}%")->orWhereHas('user', fn ($u) => $u->where('name', 'like', "%{$t}%")->orWhere('email', 'like', "%{$t}%"))))
            ->when($f['status'] ?? null, fn ($q, $s) => $q->where('status', $s))
            ->when($f['table'] ?? null, fn ($q, $t) => $q->whereHas('table', fn ($w) => $w->where('code', $t)))
            ->when($f['from'] ?? null, fn ($q, $d) => $q->where('starts_at', '>=', $d))
            ->when($f['to'] ?? null, fn ($q, $d) => $q->where('starts_at', '<=', $d.' 23:59:59'))
            ->orderBy($sort, ($f['dir'] ?? 'desc') === 'asc' ? 'asc' : 'desc');

        return Inertia::render('admin/reservations', [
            'reservations' => $q->paginate(15)->withQueryString()->through(fn ($r) => Present::reservation($r)),
            'filters' => $f + ['sort' => $sort],
            'tables' => PoolTable::orderBy('code')->pluck('code'),
            'counts' => Reservation::selectRaw('status, COUNT(*) c')->groupBy('status')->pluck('c', 'status'),
        ]);
    }

    public function cancel(Request $request, Reservation $reservation, ReservationService $service): RedirectResponse
    {
        $data = $request->validate(['reason' => ['required', 'string', 'max:200']]);
        $service->cancel($reservation, $request->user(), 'staff', $data['reason']);

        return back()->with('success', "{$reservation->code} cancelled and refunded (simulated). The customer was notified.");
    }
}
