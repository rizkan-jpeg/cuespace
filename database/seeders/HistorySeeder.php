<?php

namespace Database\Seeders;

use App\Exceptions\BusinessRuleException;
use App\Models\Order;
use App\Models\PlaySession;
use App\Models\PoolTable;
use App\Models\Product;
use App\Models\Promo;
use App\Models\Tournament;
use App\Models\TournamentMatch;
use App\Models\User;
use App\Services\AvailabilityService;
use App\Services\CheckoutService;
use App\Services\Code;
use App\Services\OrderService;
use App\Services\ReservationService;
use App\Services\SessionService;
use App\Services\ShiftService;
use App\Services\TournamentService;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Builds ~8 weeks of synthetic venue activity by replaying events through the
 * real services with a moving clock (Carbon::setTestNow). Every invoice, stock
 * movement, loyalty point and shift total is therefore produced by the same
 * code paths the app uses, and only events up to the real "now" are executed,
 * so tables that are mid-game right now show as live on the floor plan.
 */
class HistorySeeder extends Seeder
{
    private const DAYS_BACK = 55;

    private const DAYS_AHEAD = 6;

    /** @var array<int, array{0: Carbon, 1: int, 2: callable}> */
    private array $events = [];

    private int $seq = 0;

    /** @var array<string,int> */
    private array $skipped = [];

    private Carbon $realNow;

    private User $admin;

    /** @var User[] */
    private array $cashiers;

    private User $member;

    /** @var Collection<int, User> */
    private $customers;

    /** @var Collection<int, Product> */
    private $products;

    public function __construct(
        private SessionService $sessions,
        private CheckoutService $checkout,
        private OrderService $orders,
        private ReservationService $reservations,
        private ShiftService $shifts,
        private TournamentService $tournaments,
    ) {}

    public function run(): void
    {
        mt_srand(20261213);
        $this->realNow = Carbon::now();
        DB::connection()->disableQueryLog();

        $this->createPeople();
        $this->products = Product::all();

        $first = $this->realNow->copy()->startOfDay()->subDays(self::DAYS_BACK);
        $this->at($first->copy()->subDays(4)->setTime(9, 0), fn () => $this->restock(90));

        for ($d = 0; $d <= self::DAYS_BACK + self::DAYS_AHEAD; $d++) {
            $this->planDay($first->copy()->addDays($d));
        }
        $this->planTournaments();

        usort($this->events, fn ($a, $b) => [$a[0]->getTimestamp(), $a[1]] <=> [$b[0]->getTimestamp(), $b[1]]);

        DB::transaction(function () {
            foreach ($this->events as [$when, , $fn]) {
                if ($when->gt($this->realNow)) {
                    break;
                }
                Carbon::setTestNow($when);
                try {
                    $fn();
                } catch (BusinessRuleException $e) {
                    // A planned step can legitimately fail (e.g. stock ran out); real venues see the same.
                    $this->skipped[$e->getMessage()] = ($this->skipped[$e->getMessage()] ?? 0) + 1;
                }
            }
        });
        Carbon::setTestNow();

        $this->demoTouches();
        arsort($this->skipped);
        foreach (array_slice($this->skipped, 0, 8, true) as $msg => $n) {
            $this->command?->line("  skipped {$n}× {$msg}");
        }
    }

    // ---------------------------------------------------------------- people

    private function createPeople(): void
    {
        $make = fn (string $name, string $email, string $role, ?string $phone = null) => User::create([
            'name' => $name, 'email' => $email, 'password' => 'password', 'role' => $role,
            'email_verified_at' => $this->realNow, 'phone' => $phone,
            'created_at' => $this->realNow->copy()->subDays(120),
        ]);

        $make('Rafi Hartono', 'owner@cuespace.test', 'owner');
        $this->admin = $make('Nadia Putri', 'admin@cuespace.test', 'admin');
        $this->cashiers = [
            $make('Dimas Prasetyo', 'cashier@cuespace.test', 'cashier'),
            $make('Salsa Maharani', 'cashier2@cuespace.test', 'cashier'),
        ];
        $this->member = $make('Arif Ramadhan', 'member@cuespace.test', 'customer', '+62 812-0000-1001');
        $this->member->update(['membership_tier_id' => 1]);

        $first = ['Bayu', 'Citra', 'Fajar', 'Gita', 'Hendra', 'Intan', 'Joko', 'Kirana', 'Laras', 'Maulana', 'Nanda', 'Oki', 'Putra', 'Rani', 'Satria', 'Tasya', 'Umar', 'Vina', 'Wahyu', 'Yusuf', 'Zahra', 'Aldi', 'Bella', 'Cahya'];
        $last = ['Saputra', 'Lestari', 'Wijaya', 'Kurniawan', 'Pratama', 'Anggraini', 'Hidayat', 'Siregar', 'Nasution', 'Utami', 'Firmansyah', 'Rahmawati'];
        $customers = collect([$this->member]);
        for ($i = 0; $i < 46; $i++) {
            $name = $first[$i % count($first)].' '.$last[($i * 7) % count($last)];
            $u = User::create([
                'name' => $name, 'email' => 'player'.str_pad((string) ($i + 1), 2, '0', STR_PAD_LEFT).'@example.test',
                'password' => 'password', 'role' => 'customer', 'membership_tier_id' => 1, 'email_verified_at' => $this->realNow,
                'created_at' => $this->realNow->copy()->subDays(mt_rand(3, 150)),
            ]);
            $customers->push($u);
        }
        $this->customers = $customers;
    }

    private function customer(): User
    {
        // The demo member is a regular; others are drawn with a long tail.
        if (mt_rand(1, 100) <= 3) {
            return $this->member;
        }
        $n = $this->customers->count() - 1;
        $i = 1 + (int) floor($n * (mt_rand(0, 1000) / 1000) ** 1.6);

        return $this->customers[min($i, $n)];
    }

    // ------------------------------------------------------------- schedule

    private function at(Carbon $when, callable $fn): void
    {
        $this->events[] = [$when, $this->seq++, $fn];
    }

    private function cashierAt(Carbon $t): User
    {
        $weekend = $t->isoWeekday() >= 6;
        $morning = $t->hour < 17;

        return $this->cashiers[($morning xor $weekend) ? 0 : 1];
    }

    private function planDay(Carbon $day): void
    {
        $future = $day->gt($this->realNow->copy()->endOfDay());
        $isPast = $day->lt($this->realNow->copy()->startOfDay());
        $weekend = $day->isoWeekday() >= 5;

        if (! $future) {
            foreach ([[9, 50, 17, 10], [16, 50, 24, 10]] as [$oh, $om, $ch, $cm]) {
                $open = $day->copy()->setTime($oh, $om);
                $cashier = $this->cashierAt($open->copy()->addMinutes(20));
                $this->at($open, fn () => $this->shifts->open($cashier, 500000));
                $this->at($day->copy()->setTime(0, 0)->addHours($ch)->addMinutes($cm), function () use ($cashier) {
                    $shift = $cashier->openShift();
                    if ($shift) {
                        $expected = $shift->opening_cash + $this->shifts->cashTaken($shift);
                        $delta = mt_rand(1, 10) <= 7 ? 0 : (mt_rand(0, 1) ? -1 : 1) * mt_rand(1, 8) * 5000;
                        $this->shifts->close($shift, max(0, $expected + $delta), $delta ? 'Counted at close' : null);
                    }
                });
            }
            if ($day->isoWeekday() === 1) {
                $this->at($day->copy()->setTime(9, 30), fn () => $this->restock(110));
            }
        }

        foreach (PoolTable::all() as $table) {
            // Billiard halls are quiet before lunch and fill up after work: most tables open their first
            // session in the afternoon, VIP rooms in the evening on weekdays.
            $firstHour = match (true) {
                $table->type === 'vip' && ! $weekend => [15, 17, 18, 19][mt_rand(0, 3)],
                $weekend => [10, 11, 12, 13][mt_rand(0, 3)],
                default => [10, 12, 13, 14, 15, 16][mt_rand(0, 5)],
            };
            $t = $day->copy()->setTime($firstHour, 0)->addMinutes(mt_rand(0, 11) * 5);
            $close = $day->copy()->setTime(0, 0)->addDay();
            while (true) {
                $duration = [60, 60, 90, 90, 120, 120, 150, 180][mt_rand(0, 7)];
                $kind = $this->pickKind($future);
                if ($kind === 'reservation') {
                    $t = $t->copy()->minute($t->minute < 30 ? 30 : 0)->addHours($t->minute < 30 ? 0 : 1)->second(0);
                }
                if ($t->copy()->addMinutes($duration)->gt($close)) {
                    break;
                }
                if ($future && $kind !== 'reservation') {
                    // Only advance bookings exist for days that have not happened yet.
                } elseif ($kind === 'reservation') {
                    $this->planReservation($table, $t->copy(), $duration);
                } else {
                    $this->planWalkIn($table, $t->copy(), $duration, $kind === 'member');
                }

                $end = $t->copy()->addMinutes($duration);
                $gap = match (true) {
                    $end->hour >= 18 || $end->hour < 1 => mt_rand(1, 6) * 5,   // evening rush: tables turn over fast
                    $weekend => mt_rand(3, 14) * 5,
                    $end->hour >= 13 && $end->hour < 17 => mt_rand(4, 18) * 5, // weekday happy hour
                    default => mt_rand(10, 40) * 5,
                };
                $t = $t->copy()->addMinutes($duration + $gap);
            }
        }

        if ($isPast || ! $future) {
            $this->at($day->copy()->setTime(23, 55), fn () => $this->reservations->sweep());
        }
    }

    private function pickKind(bool $future): string
    {
        $r = mt_rand(1, 100);
        if ($future) {
            return $r <= 30 ? 'reservation' : 'skip';
        }

        return $r <= 30 ? 'reservation' : ($r <= 55 ? 'member' : 'guest');
    }

    private function planReservation(PoolTable $table, Carbon $start, int $minutes): void
    {
        $user = $this->customer();
        $bookedAt = $start->copy()->subMinutes(mt_rand(4 * 60, 72 * 60));
        $holder = new \stdClass;

        $this->at($bookedAt, function () use ($holder, $user, $table, $start, $minutes) {
            $holder->r = $this->reservations->create($user, $table, $start, $minutes, mt_rand(2, $table->capacity));
            $this->reservations->pay($holder->r, ['qris_sim', 'card_sim', 'transfer_sim'][mt_rand(0, 2)]);
        });

        $roll = mt_rand(1, 100);
        if ($roll <= 6) {
            $this->at($start->copy()->subHours(mt_rand(3, 20)), function () use ($holder, $user) {
                if (isset($holder->r)) {
                    $this->reservations->cancel($holder->r, $user, 'customer', 'Plans changed');
                }
            });

            return;
        }
        if ($roll <= 12) {
            return; // no-show: the nightly sweep marks it
        }

        if (mt_rand(1, 100) <= 30) {
            // Pre-ordered food for the booking.
            $this->at($bookedAt->copy()->addMinutes(2), function () use ($holder, $user) {
                if (isset($holder->r)) {
                    $order = Order::create(['code' => Code::make('ORD'), 'channel' => 'online', 'customer_id' => $user->id,
                        'reservation_id' => $holder->r->id, 'created_by' => $user->id, 'status' => Order::OPEN]);
                    $this->orders->addItems($order, $this->basket(), $user);
                }
            });
        }

        $checkIn = $start->copy()->addMinutes(mt_rand(-10, 8));
        $played = $minutes + mt_rand(-10, 5);
        $end = $checkIn->copy()->addMinutes($played)->min($start->copy()->setTime(23, 59));
        $session = new \stdClass;
        $this->at($checkIn, function () use ($holder, $session, $checkIn) {
            if (isset($holder->r)) {
                $session->s = $this->sessions->checkIn($holder->r->fresh(), $this->cashierAt($checkIn));
            }
        });
        $this->planPlay($session, $checkIn, $end, $user);
    }

    private function planWalkIn(PoolTable $table, Carbon $start, int $minutes, bool $member): void
    {
        $user = $member ? $this->customer() : null;
        $session = new \stdClass;
        $guests = ['Guest', 'Table group', 'Walk-in', null];
        $this->at($start, function () use ($session, $table, $start, $minutes, $user, $guests) {
            $session->s = $this->sessions->startWalkIn($table, $this->cashierAt($start), $user, $user ? null : $guests[mt_rand(0, 3)], $minutes);
        });
        $end = $start->copy()->addMinutes($minutes + mt_rand(-15, 10))->min($start->copy()->setTime(23, 59));
        $this->planPlay($session, $start, $end, $user);
    }

    private function planPlay(\stdClass $session, Carbon $start, Carbon $end, ?User $user): void
    {
        $span = max(20, (int) $start->diffInMinutes($end, true));

        if (mt_rand(1, 100) <= 70) {
            $orders = mt_rand(1, 10) <= 7 ? 1 : 2;
            for ($i = 0; $i < $orders; $i++) {
                $when = $start->copy()->addMinutes(mt_rand(5, max(6, $span - 10)));
                $this->at($when, function () use ($session, $user, $when) {
                    if (! isset($session->s)) {
                        return;
                    }
                    $s = $session->s->fresh();
                    if (! $s->isActive()) {
                        return;
                    }
                    $online = $user && mt_rand(1, 100) <= 35;
                    $order = $s->orders()->where('status', Order::OPEN)->where('channel', $online ? 'online' : 'pos')->first()
                        ?? Order::create(['code' => Code::make('ORD'), 'channel' => $online ? 'online' : 'pos', 'customer_id' => $user?->id,
                            'play_session_id' => $s->id, 'created_by' => $online ? $user->id : $this->cashierAt($when)->id, 'status' => Order::OPEN]);
                    $this->orders->addItems($order, $this->basket(), $online ? $user : $this->cashierAt($when));
                });
            }
        }

        if (mt_rand(1, 100) <= 15 && $span > 60) {
            $pauseAt = $start->copy()->addMinutes(mt_rand(20, $span - 30));
            $this->at($pauseAt, fn () => isset($session->s) && $session->s->fresh()->status === PlaySession::RUNNING ? $this->sessions->pause($session->s, 'Break') : null);
            $this->at($pauseAt->copy()->addMinutes(mt_rand(5, 20)), fn () => isset($session->s) && $session->s->fresh()->status === PlaySession::PAUSED ? $this->sessions->resume($session->s) : null);
        }

        if (mt_rand(1, 100) <= 12 && $span > 70) {
            $this->at($start->copy()->addMinutes(30), function () use ($session) {
                if (isset($session->s) && $session->s->fresh()->isActive()) {
                    $this->sessions->extend($session->s, 30);
                }
            });
        }

        $this->at($end, function () use ($session, $end) {
            if (! isset($session->s)) {
                return;
            }
            $s = $session->s->fresh();
            if (! $s->isActive()) {
                return;
            }
            $s = $this->sessions->end($s);
            $promo = $this->maybePromo($s);
            $preview = $this->checkout->preview($s, $promo);
            if ($preview['bill']['promo_error']) {
                $promo = null;
                $preview = $this->checkout->preview($s, null);
            }
            $this->checkout->checkoutSession($s, $this->cashierAt($end), $promo, $this->payments($preview['bill']['total']));
        });
    }

    private function basket(): array
    {
        $lines = [];
        $food = $this->products->where('product_category_id', '!=', 5)->values();
        for ($i = 0, $n = mt_rand(1, 3); $i < $n; $i++) {
            $p = $food[mt_rand(0, $food->count() - 1)];
            $lines[] = ['product_id' => $p->id, 'quantity' => mt_rand(1, 10) <= 8 ? 1 : 2];
        }
        if (mt_rand(1, 100) <= 12) {
            $gear = $this->products->where('product_category_id', 5)->values();
            $lines[] = ['product_id' => $gear[mt_rand(0, $gear->count() - 1)]->id, 'quantity' => 1];
        }

        return $lines;
    }

    private function maybePromo(PlaySession $s): ?Promo
    {
        $roll = mt_rand(1, 100);
        $code = match (true) {
            $roll <= 6 => 'HAPPYCUE',
            $roll <= 10 => 'SNACK25K',
            $roll <= 13 && $s->customer_id => 'NEWMEMBER',
            default => null,
        };

        return $code ? Promo::where('code', $code)->first() : null;
    }

    private function payments(int $due): array
    {
        if ($due === 0) {
            return [];
        }
        $method = fn () => ['cash', 'cash', 'qris_sim', 'qris_sim', 'qris_sim', 'card_sim', 'transfer_sim'][mt_rand(0, 6)];
        $parts = mt_rand(1, 100) <= 12 ? mt_rand(2, 3) : 1;
        $rows = [];
        $left = $due;
        for ($i = 1; $i <= $parts; $i++) {
            $amount = $i === $parts ? $left : (int) (floor($due / $parts / 500) * 500);
            $left -= $amount;
            $m = $method();
            $rows[] = ['method' => $m, 'amount' => $amount, 'tendered' => $m === 'cash' ? (int) (ceil($amount / 50000) * 50000) : null,
                'payer_label' => $parts > 1 ? "Player {$i}" : null];
        }

        return $rows;
    }

    private function restock(int $target): void
    {
        foreach (Product::all() as $p) {
            $goal = $p->product_category_id === 5 ? 25 : $target;
            if ($p->stock < $goal) {
                $this->orders->restock($p, $goal - $p->stock, 'restock', $this->admin, 'Weekly supplier delivery');
            }
        }
    }

    // ----------------------------------------------------------- tournaments

    private function planTournaments(): void
    {
        $now = $this->realNow;

        // 1. Completed single elimination, three weeks ago.
        $this->tournament('Kopi & Cue Open', 'single_elimination', 8, 50000, 1200000, 3,
            $now->copy()->subDays(30)->setTime(12, 0), $now->copy()->subDays(22)->setTime(18, 0), $now->copy()->subDays(21)->setTime(15, 0), 8, playAll: true,
            description: 'Eight players, race to 3, single elimination. Winner takes the trophy and a month of free table time.');

        // 2. Round robin in progress.
        $this->tournament('Weekday 9-Ball League', 'round_robin', 6, 30000, 600000, 4,
            $now->copy()->subDays(16)->setTime(12, 0), $now->copy()->subDays(10)->setTime(18, 0), $now->copy()->subDays(9)->setTime(19, 0), 5, playAll: false,
            description: 'Every player meets every other player once. Matches run on weekday evenings; standings decide the champion.');

        // 3. Open for registration.
        $this->tournament('CueSpace Championship · Season 1', 'single_elimination', 16, 75000, 3000000, 4,
            $now->copy()->subDays(6)->setTime(12, 0), $now->copy()->addDays(9)->setTime(20, 0), $now->copy()->addDays(10)->setTime(14, 0), 9, playAll: false,
            description: 'Sixteen-player knockout across two weekends. Race to 4, alternate break. Top four share the prize pool.');

        Tournament::create([
            'name' => 'Ladies Night 8-Ball', 'slug' => 'ladies-night-8-ball', 'format' => 'single_elimination', 'game' => '8-ball',
            'status' => 'draft', 'max_players' => 8, 'entry_fee' => 25000, 'prize_pool' => 500000, 'race_to' => 2,
            'registration_closes_at' => $now->copy()->addDays(20), 'starts_at' => $now->copy()->addDays(21)->setTime(18, 0),
            'description' => 'A relaxed knockout night. Rules and format are still being finalised.',
        ]);
    }

    private function tournament(string $name, string $format, int $max, int $fee, int $prize, int $race, Carbon $opens, Carbon $closes, Carbon $starts, int $entrants, bool $playAll, string $description): void
    {
        $holder = new \stdClass;
        $this->at($opens, function () use ($holder, $name, $format, $max, $fee, $prize, $race, $closes, $starts, $description) {
            $holder->t = Tournament::create([
                'name' => $name, 'slug' => str($name)->slug(), 'format' => $format, 'game' => $format === 'round_robin' ? '9-ball' : '8-ball',
                'status' => 'registration', 'max_players' => $max, 'entry_fee' => $fee, 'prize_pool' => $prize, 'race_to' => $race,
                'registration_closes_at' => $closes, 'starts_at' => $starts, 'description' => $description,
                'rules' => "Race to {$race}. Winner breaks next rack. Players must check in 15 minutes before their match. Standard WPA rules apply.",
            ]);
        });

        $pool = $this->customers->reject(fn ($u) => $u->is($this->member))->shuffle()->take($entrants)->values();
        foreach ($pool as $i => $u) {
            $this->at($opens->copy()->addHours(3 + $i * 9), fn () => isset($holder->t) ? $this->tournaments->register($u, $holder->t->fresh(), ['qris_sim', 'cash', 'card_sim'][mt_rand(0, 2)]) : null);
        }

        $this->at($starts->copy()->subMinutes(30), function () use ($holder) {
            $holder->t->fresh()->update(['status' => 'registration']);
            $this->tournaments->generate($holder->t->fresh());
        });

        // Play matches one every 25 minutes; the league only gets partway.
        for ($k = 0; $k < 40; $k++) {
            $this->at($starts->copy()->addMinutes(25 * $k + ($format === 'round_robin' ? intdiv($k, 3) * 1440 : 0)), function () use ($holder, $race, $playAll, $k) {
                $t = $holder->t->fresh();
                if ($t->status !== 'ongoing' || (! $playAll && $k >= 6)) {
                    return;
                }
                $m = TournamentMatch::where('tournament_id', $t->id)->where('status', 'ready')->orderBy('round')->orderBy('position')->first();
                if ($m) {
                    $loser = mt_rand(0, $race - 1);
                    mt_rand(0, 1) ? $this->tournaments->recordResult($m, $race, $loser, mt_rand(1, 7)) : $this->tournaments->recordResult($m, $loser, $race, mt_rand(1, 7));
                }
            });
        }
    }

    // ------------------------------------------------------------- finishing

    private function demoTouches(): void
    {
        // Keep only recent notifications unread so the bell is meaningful.
        DB::table('notifications')->where('created_at', '<', $this->realNow->copy()->subDays(2))->update(['read_at' => $this->realNow]);

        // A stock count found breakage: two items end up below their reorder point.
        foreach (['NC-MAT' => 'Damaged in storage', 'SN-WNG' => 'Expired stock removed'] as $sku => $why) {
            $p = Product::where('sku', $sku)->first();
            $drop = $p->stock - max(0, $p->low_stock_threshold - mt_rand(3, 8));
            if ($drop > 0) {
                $this->orders->restock($p, -$drop, 'adjustment', $this->admin, $why);
            }
        }

        // One unpaid booking in its payment hold window, if the venue is still open today.
        $slot = $this->realNow->copy()->addHours(3)->minute(0)->second(0);
        if ($slot->hour >= 11 && $slot->hour <= 21) {
            $free = PoolTable::where('type', 'regular')->get()->first(fn ($t) => ! app(AvailabilityService::class)->conflictingReservation($t, $slot, $slot->copy()->addHour()));
            $guest = $this->customers[7];
            if ($free) {
                try {
                    $this->reservations->create($guest, $free, $slot, 60, 2);
                } catch (BusinessRuleException) {
                }
            }
        }
    }
}
