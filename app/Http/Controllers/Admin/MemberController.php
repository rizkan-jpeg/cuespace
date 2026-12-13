<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\MembershipTier;
use App\Models\User;
use App\Services\LoyaltyService;
use App\Support\Present;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class MemberController extends Controller
{
    public function index(Request $request): Response
    {
        $sort = in_array($request->query('sort'), ['lifetime_points', 'created_at', 'name', 'last_login_at'], true) ? $request->query('sort') : 'lifetime_points';
        $q = User::with('tier:id,name,slug,color')->where('role', 'customer')
            ->withSum(['invoices as spent' => fn ($q) => $q->where('status', 'paid')], 'total')
            ->withCount(['sessions as visits' => fn ($q) => $q->where('status', 'ended')])
            ->when($request->query('q'), fn ($q, $t) => $q->where(fn ($w) => $w->where('name', 'like', "%{$t}%")->orWhere('email', 'like', "%{$t}%")->orWhere('phone', 'like', "%{$t}%")))
            ->when($request->query('tier'), fn ($q, $t) => $q->where('membership_tier_id', $t))
            ->orderBy($sort, $sort === 'name' ? 'asc' : 'desc');

        return Inertia::render('admin/members', [
            'members' => $q->paginate(20)->withQueryString()->through(fn ($u) => [
                'id' => $u->id, 'name' => $u->name, 'email' => $u->email, 'phone' => $u->phone, 'tier' => $u->tier?->only(['name', 'slug', 'color']),
                'points' => $u->loyalty_points, 'lifetime' => $u->lifetime_points, 'spent' => (int) $u->spent, 'visits' => $u->visits,
                'is_active' => $u->is_active, 'joined' => $u->created_at->toIso8601String(), 'last_login_at' => $u->last_login_at?->toIso8601String(),
            ]),
            'tiers' => MembershipTier::orderBy('min_points')->withCount('members')->get(),
            'filters' => $request->only(['q', 'tier']) + ['sort' => $sort],
        ]);
    }

    public function show(User $user): Response
    {
        abort_unless($user->role->value === 'customer', 404);
        $user->load('tier');

        return Inertia::render('admin/member-show', [
            'member' => $user->only(['id', 'name', 'email', 'phone', 'loyalty_points', 'lifetime_points', 'is_active']) + [
                'tier' => $user->tier?->only(['name', 'slug', 'color']), 'joined' => $user->created_at->toIso8601String()],
            'ledger' => $user->loyaltyTransactions()->latest()->limit(30)->get()->map(fn ($t) => $t->only(['id', 'points', 'balance_after', 'reason', 'description']) + ['at' => $t->created_at->toIso8601String()]),
            'reservations' => $user->reservations()->with('table')->latest('starts_at')->limit(10)->get()->map(fn ($r) => Present::reservation($r)),
            'invoices' => $user->invoices()->latest('paid_at')->limit(10)->get()->map(fn ($i) => Present::invoiceRow($i)),
        ]);
    }

    public function points(Request $request, User $user, LoyaltyService $loyalty): RedirectResponse
    {
        abort_unless($user->role->value === 'customer', 404);
        $data = $request->validate(['points' => ['required', 'integer', 'not_in:0', 'between:-5000,5000'], 'description' => ['required', 'string', 'max:160']]);
        if ($user->loyalty_points + $data['points'] < 0) {
            return back()->withErrors(['points' => "The member only has {$user->loyalty_points} points."]);
        }
        $loyalty->adjust($user, (int) $data['points'], $data['description']);
        AuditLog::record('member.points_adjusted', $user, $data);

        return back()->with('success', 'Points adjusted.');
    }

    public function updateTier(Request $request, MembershipTier $tier): RedirectResponse
    {
        $data = $request->validate([
            'table_discount_percent' => ['required', 'integer', 'between:0,50'],
            'fnb_discount_percent' => ['required', 'integer', 'between:0,50'],
            'points_multiplier' => ['required', 'numeric', 'between:1,5'],
            'booking_window_days' => ['required', 'integer', 'between:1,60'],
            'perks' => ['nullable', 'array', 'max:6'], 'perks.*' => ['string', 'max:80'],
        ]);
        $tier->update($data);
        AuditLog::record('tier.updated', $tier, ['changes' => $tier->getChanges()]);

        return back()->with('success', "{$tier->name} tier saved.");
    }
}
