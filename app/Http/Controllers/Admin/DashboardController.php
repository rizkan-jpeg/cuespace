<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Invoice;
use App\Models\PlaySession;
use App\Models\PoolTable;
use App\Models\Product;
use App\Models\Reservation;
use App\Models\Tournament;
use App\Support\Present;
use Inertia\Inertia;
use Inertia\Response;

/** Operations overview for the manager on duty. */
class DashboardController extends Controller
{
    public function index(): Response
    {
        $today = Reservation::with(['table', 'user'])->whereDate('starts_at', today())->orderBy('starts_at')->get();
        $hourly = array_fill_keys(range(config('cuespace.open_hour'), config('cuespace.close_hour') - 1), 0);
        foreach ($today->whereIn('status', [Reservation::CONFIRMED, Reservation::CHECKED_IN, Reservation::COMPLETED]) as $r) {
            for ($t = $r->starts_at->copy(); $t->lt($r->ends_at); $t->addHour()) {
                if (isset($hourly[$t->hour])) {
                    $hourly[$t->hour]++;
                }
            }
        }

        return Inertia::render('admin/dashboard', [
            'stats' => [
                'tables_live' => PlaySession::whereIn('status', ['running', 'paused'])->count(),
                'tables_total' => PoolTable::where('is_active', true)->count(),
                'maintenance' => PoolTable::where('status', 'maintenance')->count(),
                'bookings_today' => $today->whereIn('status', [Reservation::CONFIRMED, Reservation::CHECKED_IN, Reservation::COMPLETED])->count(),
                'revenue_today' => (int) Invoice::paid()->whereDate('paid_at', today())->sum('total'),
                'low_stock' => Product::lowStock()->where('is_active', true)->count(),
            ],
            'bookings' => $today->map(fn ($r) => Present::reservation($r)),
            'booking_load' => collect($hourly)->map(fn ($c, $h) => ['hour' => sprintf('%02d:00', $h), 'tables' => $c])->values(),
            'low_stock' => Product::with('category')->lowStock()->where('is_active', true)->orderBy('stock')->limit(6)->get()->map(fn ($p) => Present::product($p)),
            'tournaments' => Tournament::whereIn('status', ['registration', 'ongoing'])->withCount('confirmedRegistrations')->get()->map(fn ($t) => Present::tournamentCard($t)),
            'activity' => AuditLog::with('user:id,name')->latest('created_at')->limit(10)->get()->map(fn ($a) => [
                'id' => $a->id, 'action' => $a->action, 'user' => $a->user?->name, 'at' => $a->created_at->toIso8601String(), 'properties' => $a->properties,
            ]),
        ]);
    }
}
