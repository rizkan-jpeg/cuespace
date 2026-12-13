<?php

namespace Tests\Feature\CueSpace;

use App\Models\Invoice;
use App\Models\Tournament;
use App\Models\TournamentMatch;
use App\Services\TournamentService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class TournamentTest extends TestCase
{
    use RefreshDatabase;

    private function tournament(string $format, int $max = 8): Tournament
    {
        return Tournament::create(['name' => 'Test Cup', 'slug' => 'test-cup-'.$format, 'format' => $format, 'game' => '8-ball', 'status' => 'registration',
            'max_players' => $max, 'entry_fee' => 50000, 'prize_pool' => 1000000, 'race_to' => 3,
            'registration_closes_at' => now()->addDay(), 'starts_at' => now()->addDays(2)]);
    }

    private function enter(Tournament $t, int $n): array
    {
        $players = [];
        for ($i = 0; $i < $n; $i++) {
            $players[] = $u = $this->user();
            $this->actingAs($u)->post("/tournaments/{$t->slug}/register", ['method' => 'qris_sim'])->assertSessionHasNoErrors();
        }

        return $players;
    }

    public function test_registration_charges_the_entry_fee_and_respects_capacity(): void
    {
        $this->venue();
        $t = $this->tournament('single_elimination', 4);
        [$first] = $this->enter($t, 4);
        $this->assertSame(4, $t->confirmedRegistrations()->count());
        $this->actingAs($this->user())->post("/tournaments/{$t->slug}/register", ['method' => 'qris_sim'])->assertSessionHasErrors();
        $this->actingAs($first)->post("/tournaments/{$t->slug}/register", ['method' => 'qris_sim'])->assertSessionHasErrors();

        $this->actingAs($first)->delete("/tournaments/{$t->slug}/register")->assertSessionHasNoErrors();
        $this->assertSame(3, $t->confirmedRegistrations()->count());
    }

    public function test_six_player_knockout_gives_byes_to_top_seeds_and_crowns_a_champion(): void
    {
        $this->venue();
        $t = $this->tournament('single_elimination');
        $this->enter($t, 6);
        $admin = $this->user('admin');
        $this->actingAs($admin)->post("/admin/tournaments/{$t->slug}/draw")->assertSessionHasNoErrors();

        $t->refresh();
        $this->assertSame('ongoing', $t->status);
        $this->assertSame(7, $t->matches()->count()); // 4 + 2 + 1
        $this->assertSame(2, $t->matches()->where('status', 'bye')->count());

        // Invalid race-to score is refused.
        $m = $t->matches()->where('status', 'ready')->first();
        $this->post("/admin/tournaments/{$t->slug}/matches/{$m->id}", ['score1' => 2, 'score2' => 2])->assertSessionHasErrors();

        while ($m = TournamentMatch::where('tournament_id', $t->id)->where('status', 'ready')->orderBy('round')->orderBy('position')->first()) {
            $this->post("/admin/tournaments/{$t->slug}/matches/{$m->id}", ['score1' => 3, 'score2' => 1])->assertSessionHasNoErrors();
        }
        $t->refresh();
        $this->assertSame('completed', $t->status);
        $this->assertNotNull($t->champion_id);
        $this->assertSame($t->champion_id, $t->matches()->orderByDesc('round')->first()->winner_id);
    }

    public function test_round_robin_creates_every_pairing_once_and_ranks_by_wins(): void
    {
        $this->venue();
        $t = $this->tournament('round_robin', 6);
        $players = $this->enter($t, 5);
        app(TournamentService::class)->generate($t);

        $matches = $t->matches()->whereNotNull('player1_id')->whereNotNull('player2_id')->get();
        $this->assertCount(10, $matches); // 5·4/2
        $pairs = $matches->map(fn ($m) => collect([$m->player1_id, $m->player2_id])->sort()->implode('-'))->unique();
        $this->assertCount(10, $pairs);

        foreach ($matches as $m) {
            $p1wins = $m->player1_id === $players[0]->id || ($m->player2_id !== $players[0]->id && $m->player1_id < $m->player2_id);
            app(TournamentService::class)->recordResult($m, $p1wins ? 3 : 0, $p1wins ? 0 : 3);
        }
        $standings = app(TournamentService::class)->standings($t->refresh());
        $this->assertSame($players[0]->id, $standings->first()['user_id']);
        $this->assertSame(4, $standings->first()['won']);
    }

    public function test_cancelling_a_tournament_refunds_every_entry(): void
    {
        $this->venue();
        $t = $this->tournament('single_elimination');
        $this->enter($t, 3);
        $this->actingAs($this->user('admin'))->put("/admin/tournaments/{$t->slug}", ['status' => 'cancelled'])->assertSessionHasNoErrors();
        $this->assertSame('cancelled', $t->refresh()->status);
        $this->assertSame(3, Invoice::where('type', 'tournament_entry')->where('status', 'refunded')->count());
    }
}
