<?php

namespace App\Http\Controllers\Pos;

use App\Http\Controllers\Controller;
use App\Services\ShiftService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ShiftController extends Controller
{
    public function __construct(private ShiftService $shifts) {}

    public function show(Request $request): Response
    {
        $user = $request->user();
        $open = $user->openShift();

        return Inertia::render('pos/shift', [
            'open' => $open ? $open->only(['id', 'opening_cash']) + ['opened_at' => $open->opened_at->toIso8601String(), 'summary' => $this->shifts->summary($open)] : null,
            'history' => $user->shifts()->whereNotNull('closed_at')->latest('opened_at')->limit(10)->get()->map(fn ($s) => $s->only(['id', 'opening_cash', 'expected_cash', 'counted_cash', 'variance', 'notes']) + [
                'opened_at' => $s->opened_at->toIso8601String(), 'closed_at' => $s->closed_at->toIso8601String(), 'revenue' => (int) $s->invoices()->where('status', 'paid')->sum('total'),
            ]),
            'methods' => config('cuespace.payment_methods'),
        ]);
    }

    public function open(Request $request): RedirectResponse
    {
        $data = $request->validate(['opening_cash' => ['required', 'integer', 'min:0', 'max:50000000']]);
        $this->shifts->open($request->user(), (int) $data['opening_cash']);

        return to_route('pos.floor')->with('success', 'Shift opened. Have a good one.');
    }

    public function close(Request $request): RedirectResponse
    {
        $data = $request->validate(['counted_cash' => ['required', 'integer', 'min:0', 'max:500000000'], 'notes' => ['nullable', 'string', 'max:200']]);
        $shift = $this->shifts->requireOpen($request->user());
        $closed = $this->shifts->close($shift, (int) $data['counted_cash'], $data['notes'] ?? null);

        return back()->with('success', 'Shift closed. Variance Rp'.number_format($closed->variance, 0, ',', '.').'.');
    }
}
