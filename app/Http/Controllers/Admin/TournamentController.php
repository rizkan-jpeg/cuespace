<?php

namespace App\Http\Controllers\Admin;

use App\Exceptions\BusinessRuleException;
use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\PoolTable;
use App\Models\Tournament;
use App\Models\TournamentMatch;
use App\Services\TournamentService;
use App\Support\Present;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class TournamentController extends Controller
{
    public function __construct(private TournamentService $service) {}

    public function index(): Response
    {
        return Inertia::render('admin/tournaments', [
            'tournaments' => Tournament::withCount('confirmedRegistrations')->with('champion:id,name')->latest('starts_at')->get()->map(fn ($t) => Present::tournamentCard($t)),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $data = $this->validated($request);
        $data['slug'] = Str::slug($data['name']).'-'.Str::lower(Str::random(4));
        $t = Tournament::create($data + ['status' => 'draft']);
        AuditLog::record('tournament.created', $t);

        return to_route('admin.tournaments.show', $t)->with('success', 'Tournament created as a draft.');
    }

    public function show(Tournament $tournament): Response
    {
        $tournament->load('registrations.user:id,name,email');

        return Inertia::render('admin/tournament-show', [
            'tournament' => Present::tournamentDetail($tournament->load('champion:id,name')),
            'registrations' => $tournament->registrations->sortBy('id')->map(fn ($r) => ['id' => $r->id, 'name' => $r->user->name, 'email' => $r->user->email,
                'status' => $r->status, 'seed' => $r->seed, 'at' => $r->created_at->toIso8601String()])->values(),
            'tables' => PoolTable::where('is_active', true)->orderBy('code')->get(['id', 'code']),
        ]);
    }

    public function update(Request $request, Tournament $tournament): RedirectResponse
    {
        if ($request->has('status')) {
            $status = $request->validate(['status' => ['required', Rule::in(['registration', 'cancelled', 'draft'])]])['status'];
            $allowed = ['draft' => ['registration', 'cancelled'], 'registration' => ['draft', 'cancelled']][$tournament->status] ?? [];
            if (! in_array($status, $allowed, true)) {
                throw new BusinessRuleException("A {$tournament->status} tournament cannot move to {$status}.", 'status');
            }
            if ($status === 'draft' && $tournament->confirmedRegistrations()->exists()) {
                throw new BusinessRuleException('Players have registered; cancel the tournament instead.', 'status');
            }
            if ($status === 'cancelled') {
                foreach ($tournament->confirmedRegistrations()->with('user')->get() as $reg) {
                    $this->service->withdraw($reg->user, $tournament, force: true);
                }
            }
            $tournament->update(['status' => $status]);
            AuditLog::record('tournament.status', $tournament, ['status' => $status]);

            return back()->with('success', 'Tournament is now '.str_replace('_', ' ', $status).'.');
        }
        if ($request->has('seeds')) {
            $data = $request->validate(['seeds' => ['array'], 'seeds.*' => ['nullable', 'integer', 'min:1', 'max:64']]);
            foreach ($data['seeds'] as $regId => $seed) {
                $tournament->registrations()->whereKey($regId)->update(['seed' => $seed]);
            }

            return back()->with('success', 'Seeds saved.');
        }
        if (! in_array($tournament->status, ['draft', 'registration'], true)) {
            throw new BusinessRuleException('Details are locked once the draw is made.', 'name');
        }
        $tournament->update($this->validated($request, $tournament));
        AuditLog::record('tournament.updated', $tournament, ['changes' => $tournament->getChanges()]);

        return back()->with('success', 'Tournament saved.');
    }

    public function draw(Tournament $tournament): RedirectResponse
    {
        $this->service->generate($tournament);
        AuditLog::record('tournament.draw', $tournament);

        return back()->with('success', 'Draw made. Matches are ready.');
    }

    public function result(Request $request, Tournament $tournament, TournamentMatch $match): RedirectResponse
    {
        abort_unless($match->tournament_id === $tournament->id, 404);
        $data = $request->validate(['score1' => ['required', 'integer', 'min:0', 'max:50'], 'score2' => ['required', 'integer', 'min:0', 'max:50'], 'pool_table_id' => ['nullable', 'exists:pool_tables,id']]);
        $this->service->recordResult($match, (int) $data['score1'], (int) $data['score2'], $data['pool_table_id'] ?? null);
        AuditLog::record('tournament.result', $match, $data);

        return back()->with('success', 'Result saved.');
    }

    private function validated(Request $request, ?Tournament $t = null): array
    {
        return $request->validate([
            'name' => ['required', 'string', 'max:80'],
            'format' => ['required', Rule::in(['single_elimination', 'round_robin'])],
            'game' => ['required', Rule::in(['8-ball', '9-ball', '10-ball'])],
            'max_players' => ['required', 'integer', 'min:3', 'max:64', function ($a, $v, $fail) use ($request) {
                if ($request->input('format') === 'round_robin' && $v > 12) {
                    $fail('Round robin is limited to 12 players.');
                }
            }, ...($t ? ['gte:'.$t->confirmedRegistrations()->count()] : [])],
            'entry_fee' => ['required', 'integer', 'min:0', 'max:5000000'],
            'prize_pool' => ['required', 'integer', 'min:0', 'max:500000000'],
            'race_to' => ['required', 'integer', 'min:1', 'max:15'],
            'registration_closes_at' => ['required', 'date', 'after:now'],
            'starts_at' => ['required', 'date', 'after_or_equal:registration_closes_at'],
            'description' => ['nullable', 'string', 'max:1000'],
            'rules' => ['nullable', 'string', 'max:3000'],
        ]);
    }
}
