<?php

namespace App\Http\Controllers\Customer;

use App\Http\Controllers\Controller;
use App\Models\MembershipTier;
use App\Models\PlaySession;
use App\Models\Reservation;
use App\Models\Tournament;
use App\Support\Present;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user()->load('tier');
        $next = MembershipTier::where('min_points', '>', $user->lifetime_points)->orderBy('min_points')->first();
        $visits = PlaySession::where('customer_id', $user->id)->where('status', 'ended');

        return Inertia::render('customer/dashboard', [
            'upcoming' => $user->reservations()->with('table')->whereIn('status', [Reservation::PENDING, Reservation::CONFIRMED])
                ->where('ends_at', '>', now())->orderBy('starts_at')->get()->map(fn ($r) => Present::reservation($r)),
            'active_session' => ($s = PlaySession::with('table', 'reservation')->where('customer_id', $user->id)->whereIn('status', ['running', 'paused'])->first())
                ? ['table' => $s->table->code, 'table_name' => $s->table->name] + Present::liveSession($s) : null,
            'membership' => [
                'tier' => $user->tier?->only(['name', 'slug', 'color', 'perks', 'table_discount_percent', 'fnb_discount_percent', 'points_multiplier']),
                'points' => $user->loyalty_points, 'lifetime' => $user->lifetime_points,
                'next' => $next ? ['name' => $next->name, 'min_points' => $next->min_points, 'remaining' => $next->min_points - $user->lifetime_points] : null,
            ],
            'stats' => [
                'visits' => (clone $visits)->count(),
                'hours' => round((clone $visits)->sum('billed_minutes') / 60, 1),
                'spent' => (int) $user->invoices()->where('status', 'paid')->sum('total'),
                'favourite_table' => (clone $visits)->selectRaw('pool_table_id, COUNT(*) c')->groupBy('pool_table_id')->orderByDesc('c')->first()?->table?->code,
            ],
            'recent' => $user->invoices()->where('status', '!=', 'void')->latest('paid_at')->limit(5)->get()->map(fn ($i) => Present::invoiceRow($i)),
            'tournaments' => Tournament::where('status', 'registration')->withCount('confirmedRegistrations')->orderBy('starts_at')->limit(2)->get()
                ->map(fn ($t) => Present::tournamentCard($t) + ['joined' => $t->registrations()->where('user_id', $user->id)->where('status', 'confirmed')->exists()]),
        ]);
    }
}
