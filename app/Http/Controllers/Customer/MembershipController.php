<?php

namespace App\Http\Controllers\Customer;

use App\Http\Controllers\Controller;
use App\Models\MembershipTier;
use App\Support\Present;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class MembershipController extends Controller
{
    public function show(Request $request): Response
    {
        $user = $request->user()->load('tier');

        return Inertia::render('customer/membership', [
            'tiers' => MembershipTier::orderBy('min_points')->get(),
            'current' => $user->membership_tier_id,
            'points' => $user->loyalty_points,
            'lifetime' => $user->lifetime_points,
            'ledger' => $user->loyaltyTransactions()->latest()->paginate(15)->withQueryString()
                ->through(fn ($t) => $t->only(['id', 'points', 'balance_after', 'reason', 'description']) + ['at' => $t->created_at->toIso8601String()]),
            'rate' => config('cuespace.points_per_rupiah'),
        ]);
    }

    public function invoices(Request $request): Response
    {
        return Inertia::render('customer/invoices', [
            'invoices' => $request->user()->invoices()->with('payments')->latest('paid_at')->paginate(15)->through(fn ($i) => Present::invoiceRow($i)),
        ]);
    }
}
