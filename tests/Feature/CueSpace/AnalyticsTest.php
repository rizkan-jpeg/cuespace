<?php

namespace Tests\Feature\CueSpace;

use App\Services\AnalyticsService;
use App\Services\CheckoutService;
use App\Services\ReservationService;
use App\Services\SessionService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\TestCase;

class AnalyticsTest extends TestCase
{
    use RefreshDatabase;

    private function revenue(): int
    {
        $a = app(AnalyticsService::class);
        [$from, $to] = $a->range('2026-12-01', '2026-12-31');

        return $a->kpis($from, $to)['revenue'];
    }

    public function test_deposits_count_once_at_checkout_and_forfeits_count_on_no_show(): void
    {
        $this->venue('2026-12-17 12:00:00');
        $res = app(ReservationService::class);
        $cashier = $this->cashierOnShift();

        $r = $res->create($this->user(), $this->table('R01'), Carbon::parse('2026-12-17 14:00', 'Asia/Jakarta'), 60, 2);
        $res->pay($r, 'qris_sim');
        $this->assertSame(0, $this->revenue(), 'An unconsumed deposit is not revenue yet');

        $noShow = $res->create($this->user(), $this->table('R02'), Carbon::parse('2026-12-17 13:00', 'Asia/Jakarta'), 60, 2);
        $res->pay($noShow, 'qris_sim');

        $this->shiftClock('+1 hour 55 minutes'); // 13:55
        $s = app(SessionService::class)->checkIn($r, $cashier);
        $res->sweep(); // R02 13:00 + 20 min grace → no-show
        $this->assertSame($noShow->refresh()->prepaid_amount, $this->revenue());

        $this->shiftClock('+65 minutes');
        app(SessionService::class)->end($s);
        $bill = app(CheckoutService::class)->preview($s->refresh())['bill'];
        $inv = app(CheckoutService::class)->checkoutSession($s, $cashier, null, $bill['total'] ? [['method' => 'cash', 'amount' => $bill['total'], 'tendered' => $bill['total']]] : []);

        $this->assertSame($noShow->prepaid_amount + $inv->total + $inv->prepaid_credit, $this->revenue());

        app(CheckoutService::class)->void($inv, $this->user('owner'), 'Test void');
        $this->assertSame($noShow->prepaid_amount, $this->revenue(), 'Void invoices are excluded');
    }

    public function test_owner_report_exports_csv_and_pdf(): void
    {
        $this->venue('2026-12-17 19:00:00');
        $owner = $this->user('owner');
        $res = $this->actingAs($owner)->get('/owner/reports/export?period=weekly&date=2026-12-16&format=csv');
        $res->assertOk()->assertHeader('content-type', 'text/csv; charset=UTF-8');
        $this->assertStringStartsWith('date,sessions,table_revenue', $res->streamedContent());

        $pdf = $this->get('/owner/reports/export?period=monthly&date=2026-12-16&format=pdf');
        $pdf->assertOk();
        $this->assertStringStartsWith('%PDF', $pdf->getContent());
    }
}
