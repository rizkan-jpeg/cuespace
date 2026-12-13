<?php

namespace App\Services;

use App\Exceptions\BusinessRuleException;
use App\Models\AuditLog;
use App\Models\Invoice;
use App\Models\Tournament;
use App\Models\TournamentMatch;
use App\Models\TournamentRegistration;
use App\Models\User;
use App\Notifications\CueNotification;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class TournamentService
{
    public function __construct(private PaymentRecorder $payments) {}

    public function register(User $user, Tournament $tournament, string $method): TournamentRegistration
    {
        return DB::transaction(function () use ($user, $tournament, $method) {
            $t = Tournament::whereKey($tournament->id)->lockForUpdate()->firstOrFail();
            if (! $t->isOpenForRegistration()) {
                throw new BusinessRuleException('Registration for this tournament is closed.', 'method');
            }
            $existing = $t->registrations()->where('user_id', $user->id)->first();
            if ($existing?->status === 'confirmed') {
                throw new BusinessRuleException('You are already registered.', 'method');
            }
            if ($t->confirmedRegistrations()->count() >= $t->max_players) {
                throw new BusinessRuleException('This tournament is full.', 'method');
            }

            $invoice = null;
            if ($t->entry_fee > 0) {
                $rows = $this->payments->validate($t->entry_fee, [['method' => $method, 'amount' => $t->entry_fee]]);
                $invoice = Invoice::create([
                    'number' => Code::invoiceNumber(now()), 'type' => 'tournament_entry', 'customer_id' => $user->id,
                    'customer_name' => $user->name, 'other_amount' => $t->entry_fee, 'subtotal' => $t->entry_fee,
                    'total' => $t->entry_fee, 'status' => 'paid', 'paid_at' => now(),
                    'lines' => [['label' => "Entry fee · {$t->name}", 'amount' => $t->entry_fee]],
                ]);
                $this->payments->record($invoice, $rows);
            }

            $reg = TournamentRegistration::updateOrCreate(
                ['tournament_id' => $t->id, 'user_id' => $user->id],
                ['status' => 'confirmed', 'invoice_id' => $invoice?->id, 'seed' => null],
            );
            $user->notify(new CueNotification('tournament', "You're in: {$t->name}", 'Brackets are drawn after registration closes on '.$t->registration_closes_at->format('D d M, H:i').'.', "/tournaments/{$t->slug}"));

            return $reg;
        });
    }

    /** $force: organiser cancellation, allowed after registration closes. */
    public function withdraw(User $user, Tournament $tournament, bool $force = false): void
    {
        DB::transaction(function () use ($user, $tournament, $force) {
            $t = Tournament::whereKey($tournament->id)->lockForUpdate()->firstOrFail();
            if (! $force && ! $t->isOpenForRegistration()) {
                throw new BusinessRuleException('Withdrawals close when registration closes.', 'tournament');
            }
            $reg = $t->registrations()->where('user_id', $user->id)->where('status', 'confirmed')->firstOrFail();
            $reg->invoice?->update(['status' => 'refunded', 'voided_at' => now(), 'void_reason' => 'Withdrew from tournament']);
            $reg->update(['status' => 'withdrawn']);
            if ($force) {
                $user->notify(new CueNotification('tournament', "{$t->name} was cancelled", 'Your entry fee has been refunded (simulated).', '/tournaments'));
            }
        });
    }

    public function generate(Tournament $tournament): void
    {
        DB::transaction(function () use ($tournament) {
            $t = Tournament::whereKey($tournament->id)->lockForUpdate()->firstOrFail();
            if (! in_array($t->status, ['draft', 'registration'], true)) {
                throw new BusinessRuleException('The bracket has already been drawn.', 'tournament');
            }
            $regs = $t->confirmedRegistrations()->get();
            if ($regs->count() < 2) {
                throw new BusinessRuleException('At least two confirmed players are needed.', 'tournament');
            }

            // Keep admin-assigned seeds, fill the rest randomly.
            $seeded = $regs->whereNotNull('seed')->sortBy('seed')->values();
            $rest = $regs->whereNull('seed')->shuffle()->values();
            $players = $seeded->concat($rest)->values();
            $players->each(fn ($r, $i) => $r->update(['seed' => $i + 1]));
            $ids = $players->pluck('user_id')->all();

            $t->format === 'round_robin' ? $this->roundRobin($t, $ids) : $this->singleElimination($t, $ids);
            $t->update(['status' => 'ongoing']);
            AuditLog::record('tournament.drawn', $t, ['players' => count($ids)]);

            User::whereIn('id', $ids)->get()->each->notify(new CueNotification('tournament', "Bracket drawn: {$t->name}", 'Check your first opponent and table.', "/tournaments/{$t->slug}"));
        });
    }

    public function recordResult(TournamentMatch $match, int $score1, int $score2, ?int $tableId = null): TournamentMatch
    {
        return DB::transaction(function () use ($match, $score1, $score2, $tableId) {
            $m = TournamentMatch::whereKey($match->id)->lockForUpdate()->firstOrFail();
            $t = $m->tournament;
            if ($t->status !== 'ongoing') {
                throw new BusinessRuleException('Results can only be recorded while the tournament is ongoing.', 'score1');
            }
            if (! $m->player1_id || ! $m->player2_id) {
                throw new BusinessRuleException('Both players must be known before recording a result.', 'score1');
            }
            $race = $t->race_to;
            if (max($score1, $score2) !== $race || min($score1, $score2) >= $race) {
                throw new BusinessRuleException("Race to {$race}: the winner must reach exactly {$race} and the loser stay below it.", 'score1');
            }
            if ($m->status === 'completed' && $m->next_match_id && TournamentMatch::whereKey($m->next_match_id)->value('status') === 'completed') {
                throw new BusinessRuleException('The next round has already been played; this result is locked.', 'score1');
            }

            $winner = $score1 > $score2 ? $m->player1_id : $m->player2_id;
            $previousWinner = $m->winner_id;
            $m->update(['score1' => $score1, 'score2' => $score2, 'winner_id' => $winner, 'status' => 'completed', 'completed_at' => now(), 'pool_table_id' => $tableId ?? $m->pool_table_id]);

            if ($t->format === 'single_elimination') {
                if ($m->next_match_id) {
                    $this->placeInNext($m, $winner, $previousWinner);
                } else {
                    $this->finish($t, $winner);
                }
            } elseif ($t->matches()->where('status', '!=', 'completed')->doesntExist()) {
                $this->finish($t, $this->standings($t)->first()['user_id']);
            }

            AuditLog::record('tournament.result', $m, ['score' => "{$score1}-{$score2}"]);

            return $m;
        });
    }

    /** Round-robin table: wins, then frame difference, then frames won. */
    public function standings(Tournament $t): Collection
    {
        $rows = [];
        foreach ($t->confirmedRegistrations()->with('user:id,name')->get() as $reg) {
            $rows[$reg->user_id] = ['user_id' => $reg->user_id, 'name' => $reg->user->name, 'played' => 0, 'won' => 0, 'lost' => 0, 'frames_for' => 0, 'frames_against' => 0];
        }
        foreach ($t->matches()->where('status', 'completed')->get() as $m) {
            foreach ([[$m->player1_id, $m->score1, $m->score2], [$m->player2_id, $m->score2, $m->score1]] as [$pid, $for, $against]) {
                if (! isset($rows[$pid])) {
                    continue;
                }
                $rows[$pid]['played']++;
                $rows[$pid]['frames_for'] += $for;
                $rows[$pid]['frames_against'] += $against;
                $m->winner_id === $pid ? $rows[$pid]['won']++ : $rows[$pid]['lost']++;
            }
        }

        return collect($rows)->map(fn ($r) => $r + ['diff' => $r['frames_for'] - $r['frames_against']])
            ->sort(fn ($a, $b) => [$b['won'], $b['diff'], $b['frames_for']] <=> [$a['won'], $a['diff'], $a['frames_for']])
            ->values();
    }

    private function singleElimination(Tournament $t, array $players): void
    {
        $size = 2;
        while ($size < count($players)) {
            $size *= 2;
        }
        $rounds = (int) log($size, 2);

        // Create from the final backwards so each match knows where its winner goes.
        $next = [];
        for ($round = $rounds; $round >= 1; $round--) {
            $count = $size / (2 ** $round);
            $current = [];
            for ($pos = 1; $pos <= $count; $pos++) {
                $parent = $next[(int) ceil($pos / 2)] ?? null;
                $current[$pos] = TournamentMatch::create([
                    'tournament_id' => $t->id, 'round' => $round, 'position' => $pos,
                    'next_match_id' => $parent?->id, 'next_slot' => $parent ? ($pos % 2 === 1 ? 1 : 2) : null,
                ]);
            }
            $next = $current;
        }

        // Standard seeding order so top seeds meet late and receive the byes.
        $order = $this->seedOrder($size);
        foreach ($next as $pos => $match) {
            $a = $players[$order[($pos - 1) * 2] - 1] ?? null;
            $b = $players[$order[($pos - 1) * 2 + 1] - 1] ?? null;
            $match->update(['player1_id' => $a, 'player2_id' => $b]);
            if ($a && $b) {
                $match->update(['status' => 'ready']);
            } else {
                $winner = $a ?? $b;
                $match->update(['status' => 'bye', 'winner_id' => $winner, 'completed_at' => now()]);
                $this->placeInNext($match->fresh(), $winner, null);
            }
        }
    }

    private function roundRobin(Tournament $t, array $players): void
    {
        if (count($players) % 2 === 1) {
            $players[] = null; // bye
        }
        $n = count($players);
        $position = 0;
        for ($round = 1; $round < $n; $round++) {
            for ($i = 0; $i < $n / 2; $i++) {
                [$a, $b] = [$players[$i], $players[$n - 1 - $i]];
                if ($a && $b) {
                    TournamentMatch::create(['tournament_id' => $t->id, 'round' => $round, 'position' => ++$position, 'player1_id' => $a, 'player2_id' => $b, 'status' => 'ready']);
                }
            }
            // Circle method: keep the first player fixed, rotate the rest.
            $fixed = array_shift($players);
            array_unshift($players, array_pop($players));
            array_unshift($players, $fixed);
        }
    }

    private function placeInNext(TournamentMatch $m, int $winner, ?int $previousWinner): void
    {
        $next = TournamentMatch::whereKey($m->next_match_id)->lockForUpdate()->first();
        $slot = $m->next_slot === 1 ? 'player1_id' : 'player2_id';
        if ($previousWinner && $next->{$slot} === $previousWinner && $next->status !== 'completed') {
            $next->{$slot} = null;
        }
        $next->{$slot} = $winner;
        $next->status = $next->player1_id && $next->player2_id ? 'ready' : 'pending';
        $next->save();
    }

    private function finish(Tournament $t, int $champion): void
    {
        $t->update(['status' => 'completed', 'champion_id' => $champion]);
        User::find($champion)?->notify(new CueNotification('tournament', "Champion of {$t->name}", 'Congratulations on winning the tournament.', "/tournaments/{$t->slug}"));
    }

    /** e.g. 8 → [1,8,4,5,2,7,3,6] */
    private function seedOrder(int $size): array
    {
        $order = [1, 2];
        while (count($order) < $size) {
            $sum = count($order) * 2 + 1;
            $new = [];
            foreach ($order as $s) {
                $new[] = $s;
                $new[] = $sum - $s;
            }
            $order = $new;
        }

        return $order;
    }
}
