<?php

namespace Tests;

use App\Models\PoolTable;
use App\Models\Product;
use App\Models\User;
use App\Services\OrderService;
use App\Services\ShiftService;
use Database\Seeders\ReferenceSeeder;
use Illuminate\Foundation\Testing\TestCase as BaseTestCase;
use Illuminate\Support\Carbon;

abstract class TestCase extends BaseTestCase
{
    /** Wednesday 16 Dec 2026, 14:00 Jakarta: inside the Mon–Thu 13–17 happy hour. */
    protected const WEDNESDAY_2PM = '2026-12-16 14:00:00';

    protected function setUp(): void
    {
        parent::setUp();
        $this->withoutVite(); // page tests must not depend on a built asset manifest
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    protected function venue(string $now = self::WEDNESDAY_2PM, int $stock = 50): void
    {
        Carbon::setTestNow(Carbon::parse($now, 'Asia/Jakarta'));
        $this->seed(ReferenceSeeder::class);
        if ($stock > 0) {
            $staff = User::factory()->role('admin')->create();
            foreach (Product::all() as $p) {
                app(OrderService::class)->restock($p, $stock, 'restock', $staff, 'Test stock');
            }
        }
    }

    protected function user(string $role = 'customer', array $attrs = []): User
    {
        return User::factory()->role($role)->create($attrs + ($role === 'customer' ? ['membership_tier_id' => 1] : []));
    }

    protected function cashierOnShift(int $float = 500000): User
    {
        $c = $this->user('cashier');
        app(ShiftService::class)->open($c, $float);

        return $c;
    }

    protected function table(string $code = 'R01'): PoolTable
    {
        return PoolTable::where('code', $code)->firstOrFail();
    }

    protected function shiftClock(string $modifier): void
    {
        Carbon::setTestNow(now()->modify($modifier));
    }
}
