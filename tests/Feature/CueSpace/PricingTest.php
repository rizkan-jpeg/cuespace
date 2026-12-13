<?php

namespace Tests\Feature\CueSpace;

use App\Models\Promo;
use App\Models\RateRule;
use App\Services\BillCalculator;
use App\Services\PricingService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\TestCase;

class PricingTest extends TestCase
{
    use RefreshDatabase;

    private function quote(string $type, string $from, string $to): array
    {
        return app(PricingService::class)->quote($type, Carbon::parse($from, 'Asia/Jakarta'), Carbon::parse($to, 'Asia/Jakarta'));
    }

    public function test_happy_hour_applies_inside_its_window_only(): void
    {
        $this->venue();
        // Wed 16:00–18:00: 60 min happy hour (30k/h) + 60 min standard (40k/h).
        $q = $this->quote('regular', '2026-12-16 16:00', '2026-12-16 18:00');
        $this->assertSame(120, $q['minutes']);
        $this->assertSame(70000, $q['amount']);
        $this->assertCount(2, $q['segments']);
        $this->assertTrue($q['segments'][0]['happy_hour']);
    }

    public function test_weekend_prime_runs_until_midnight_and_beats_the_base_rate(): void
    {
        $this->venue();
        // Fri 17:00–19:00: 60 standard 40k + 60 prime 55k.
        $this->assertSame(95000, $this->quote('regular', '2026-12-18 17:00', '2026-12-18 19:00')['amount']);
        // VIP Sat 22:00–24:00 fully prime: 2 × 120k.
        $this->assertSame(240000, $this->quote('vip', '2026-12-19 22:00', '2026-12-20 00:00')['amount']);
    }

    public function test_per_minute_billing_rounds_up_to_500(): void
    {
        $this->venue();
        // 37 minutes at 40k/h = 24,666.67 → 25,000.
        $this->assertSame(25000, $this->quote('regular', '2026-12-17 10:00', '2026-12-17 10:37')['amount']);
    }

    public function test_minimum_billed_minutes_is_applied_to_short_sessions(): void
    {
        $this->venue();
        $start = Carbon::parse('2026-12-17 11:00', 'Asia/Jakarta');
        $q = app(PricingService::class)->quoteIntervals('regular', [[$start, $start->copy()->addMinutes(12)]], 30);
        $this->assertSame(30, $q['minutes']);
        $this->assertSame(20000, $q['amount']);
    }

    public function test_cross_midnight_and_all_day_rules_are_matched(): void
    {
        $this->venue();
        RateRule::create(['table_type' => 'regular', 'label' => 'Night owl', 'hourly_rate' => 20000, 'days' => [4], 'starts_at' => '22:00', 'ends_at' => '02:00', 'priority' => 50, 'is_happy_hour' => true, 'is_active' => true]);
        $this->assertSame(20000, $this->quote('regular', '2026-12-17 23:00', '2026-12-18 00:00')['amount']);

        RateRule::create(['table_type' => 'vip', 'label' => 'Holiday', 'hourly_rate' => 150000, 'days' => [1, 2, 3, 4, 5, 6, 7], 'starts_at' => '00:00', 'ends_at' => '00:00', 'priority' => 90, 'is_happy_hour' => false, 'is_active' => true]);
        $this->assertSame(150000, $this->quote('vip', '2026-12-16 11:00', '2026-12-16 12:00')['amount']);
    }

    public function test_bill_applies_member_discount_then_promo_then_tax_then_deposit(): void
    {
        $this->venue();
        $gold = $this->user('customer', ['membership_tier_id' => 3]); // 10% table, 5% F&B
        $promo = Promo::where('code', 'SNACK25K')->first();
        $bill = app(BillCalculator::class)->calculate(100000, 200000, 0, $gold->load('tier'), $promo, 50000);

        $this->assertSame(10000 + 10000, $bill['member_discount']);
        $this->assertGreaterThan(0, $bill['promo_discount']);
        $taxable = 300000 - $bill['member_discount'] - $bill['promo_discount'];
        $this->assertSame((int) round($taxable * 0.10), $bill['tax_amount']);
        $this->assertSame(0, $bill['gross'] % 500);
        $this->assertSame($bill['gross'] - 50000, $bill['total']);
    }
}
