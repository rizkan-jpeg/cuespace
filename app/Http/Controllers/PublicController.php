<?php

namespace App\Http\Controllers;

use App\Models\MembershipTier;
use App\Models\PlaySession;
use App\Models\PoolTable;
use App\Models\RateRule;
use App\Models\Tournament;
use App\Support\Present;
use Inertia\Inertia;
use Inertia\Response;

class PublicController extends Controller
{
    public function home(): Response
    {
        $live = PlaySession::whereIn('status', [PlaySession::RUNNING, PlaySession::PAUSED])->pluck('pool_table_id');

        return Inertia::render('welcome', [
            'tables' => PoolTable::where('is_active', true)->orderBy('code')->get()->map(fn ($t) => [
                'code' => $t->code, 'name' => $t->name, 'type' => $t->type, 'x' => $t->pos_x, 'y' => $t->pos_y, 'rotation' => $t->rotation,
                'status' => $t->status === 'maintenance' ? 'maintenance' : ($live->contains($t->id) ? 'occupied' : 'available'),
            ]),
            'rates' => RateRule::where('is_active', true)->orderBy('table_type')->orderBy('priority')->get()
                ->map(fn ($r) => $r->only(['table_type', 'label', 'hourly_rate', 'days', 'starts_at', 'ends_at', 'is_happy_hour'])),
            'tiers' => MembershipTier::orderBy('min_points')->get(['name', 'slug', 'min_points', 'color', 'perks', 'table_discount_percent']),
            'tournaments' => Tournament::whereIn('status', ['registration', 'ongoing'])->withCount('confirmedRegistrations')->orderBy('starts_at')->limit(3)->get()
                ->map(fn ($t) => Present::tournamentCard($t)),
            'hours' => ['open' => config('cuespace.open_hour'), 'close' => config('cuespace.close_hour')],
        ]);
    }

    public function tournaments(): Response
    {
        return Inertia::render('tournaments/index', [
            'tournaments' => Tournament::where('status', '!=', 'draft')->withCount('confirmedRegistrations')->with('champion:id,name')
                ->orderByRaw("CASE status WHEN 'registration' THEN 0 WHEN 'ongoing' THEN 1 WHEN 'completed' THEN 2 ELSE 3 END")
                ->orderBy('starts_at')->get()->map(fn ($t) => Present::tournamentCard($t)),
        ]);
    }

    public function tournament(Tournament $tournament): Response
    {
        abort_if($tournament->status === 'draft', 404);
        $user = request()->user();

        return Inertia::render('tournaments/show', [
            'tournament' => Present::tournamentDetail($tournament->load('champion:id,name')),
            'registration' => $user ? $tournament->registrations()->where('user_id', $user->id)->value('status') : null,
            'can_register' => $user?->role->value === 'customer' && $tournament->isOpenForRegistration(),
            'payment_methods' => config('cuespace.payment_methods'),
        ]);
    }
}
