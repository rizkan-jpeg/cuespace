<?php

namespace App\Http\Controllers\Customer;

use App\Http\Controllers\Controller;
use App\Models\Tournament;
use App\Services\TournamentService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class TournamentEntryController extends Controller
{
    public function __construct(private TournamentService $tournaments) {}

    public function store(Request $request, Tournament $tournament): RedirectResponse
    {
        $data = $request->validate(['method' => [Rule::requiredIf($tournament->entry_fee > 0), Rule::in(['qris_sim', 'card_sim', 'transfer_sim'])]]);
        $this->tournaments->register($request->user(), $tournament, $data['method'] ?? 'qris_sim');

        return back()->with('success', "You're registered for {$tournament->name}.");
    }

    public function destroy(Request $request, Tournament $tournament): RedirectResponse
    {
        $this->tournaments->withdraw($request->user(), $tournament);

        return back()->with('success', 'You have withdrawn. The entry fee was refunded (simulated).');
    }
}
