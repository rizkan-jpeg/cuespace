<?php

namespace Tests\Feature\CueSpace;

use App\Models\Invoice;
use App\Models\Order;
use App\Models\PlaySession;
use App\Models\Product;
use App\Models\Promo;
use App\Models\Reservation;
use App\Models\StockMovement;
use App\Services\CheckoutService;
use App\Services\ReservationService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\TestCase;

class SessionCheckoutTest extends TestCase
{
    use RefreshDatabase;

    private function start($cashier, string $table = 'R01', array $extra = []): PlaySession
    {
        $this->actingAs($cashier)->post("/pos/tables/{$this->table($table)->id}/start", ['planned_minutes' => 60] + $extra)->assertSessionHasNoErrors();

        return PlaySession::latest('id')->firstOrFail();
    }

    public function test_cashier_without_an_open_shift_cannot_start_a_table(): void
    {
        $this->venue();
        $this->actingAs($this->user('cashier'))->post("/pos/tables/{$this->table()->id}/start", ['planned_minutes' => 60])->assertSessionHasErrors();
        $this->assertSame(0, PlaySession::count());
    }

    public function test_full_walk_in_flow_with_pause_food_split_bill_and_cash_change(): void
    {
        $this->venue('2026-12-17 19:00:00'); // Thursday evening, standard 40k/h
        $cashier = $this->cashierOnShift();
        $s = $this->start($cashier, 'R01', ['guest_name' => 'Walk-in Budi']);
        $this->assertSame('occupied', $this->table()->status);

        $beer = Product::where('sku', 'NC-SOD')->first();
        $before = $beer->stock;
        $this->post("/pos/sessions/{$s->code}/items", ['items' => [['product_id' => $beer->id, 'quantity' => 3]]])->assertSessionHasNoErrors();
        $this->assertSame($before - 3, $beer->refresh()->stock);

        $this->shiftClock('+30 minutes');
        $this->post("/pos/sessions/{$s->code}/pause", ['reason' => 'Food break']);
        $this->shiftClock('+20 minutes');
        $this->post("/pos/sessions/{$s->code}/resume");
        $this->shiftClock('+30 minutes');
        $this->post("/pos/sessions/{$s->code}/end")->assertSessionHasNoErrors();

        $s->refresh();
        $this->assertSame(60, $s->billed_minutes);           // 80 elapsed − 20 paused
        $this->assertSame(40000, $s->table_amount);
        $this->assertSame('available', $this->table()->status); // table freed before payment

        $due = (int) (ceil(round((40000 + 3 * $beer->price) * 0.1 + 40000 + 3 * $beer->price) / 500) * 500);
        $half = intdiv($due, 2);

        // Wrong total is refused.
        $this->post("/pos/sessions/{$s->code}/checkout", ['payments' => [['method' => 'cash', 'amount' => $due - 500, 'tendered' => $due]]])->assertSessionHasErrors();

        $this->post("/pos/sessions/{$s->code}/checkout", ['payments' => [
            ['method' => 'cash', 'amount' => $half, 'tendered' => $half + 3000, 'payer_label' => 'Budi'],
            ['method' => 'qris_sim', 'amount' => $due - $half, 'payer_label' => 'Andi'],
        ]])->assertRedirect()->assertSessionHasNoErrors();

        $inv = Invoice::where('play_session_id', $s->id)->firstOrFail();
        $this->assertSame($due, $inv->total);
        $this->assertCount(2, $inv->payments);
        $this->assertSame(3000, $inv->payments->firstWhere('method', 'cash')->change_due);
        $this->assertSame(Order::BILLED, Order::where('play_session_id', $s->id)->value('status'));

        // Paying twice is refused.
        $this->post("/pos/sessions/{$s->code}/checkout", ['payments' => [['method' => 'qris_sim', 'amount' => $due]]])->assertSessionHasErrors('payments');
        $this->assertSame(1, Invoice::where('play_session_id', $s->id)->count());
    }

    public function test_member_checkout_earns_points_and_counts_promo_usage_and_void_reverses_both(): void
    {
        $this->venue('2026-12-17 19:00:00');
        $cashier = $this->cashierOnShift();
        $member = $this->user();
        $s = $this->start($cashier, 'R02', ['customer_id' => $member->id]);
        $this->shiftClock('+120 minutes');
        $this->post("/pos/sessions/{$s->code}/end");
        $promo = Promo::where('code', 'NEWMEMBER')->first();
        $preview = app(CheckoutService::class)->preview($s->refresh(), $promo);
        $this->post("/pos/sessions/{$s->code}/checkout", ['promo_code' => 'newmember', 'payments' => [['method' => 'card_sim', 'amount' => $preview['bill']['total']]]])->assertSessionHasNoErrors();

        $inv = Invoice::where('play_session_id', $s->id)->first();
        $this->assertGreaterThan(0, $inv->promo_discount);
        $this->assertSame(1, $promo->refresh()->used_count);
        $points = $member->refresh()->loyalty_points;
        $this->assertSame(intdiv($inv->total, 20000), $points);

        $admin = $this->user('admin');
        $this->actingAs($admin)->post("/admin/transactions/{$inv->id}/void", ['reason' => 'Rang up the wrong table'])->assertSessionHasNoErrors();
        $this->assertSame('void', $inv->refresh()->status);
        $this->assertSame(0, $member->refresh()->loyalty_points);
        $this->assertSame(0, $promo->refresh()->used_count);
    }

    public function test_extension_is_refused_when_it_would_run_into_a_booking(): void
    {
        $this->venue('2026-12-17 17:00:00');
        $member = $this->user();
        $r = app(ReservationService::class)->create($member, $this->table('R03'), Carbon::parse('2026-12-17 19:00', 'Asia/Jakarta'), 60, 2);
        app(ReservationService::class)->pay($r, 'qris_sim');

        $cashier = $this->cashierOnShift();
        // Planned 3h would collide with the 19:00 booking.
        $this->actingAs($cashier)->post("/pos/tables/{$this->table('R03')->id}/start", ['planned_minutes' => 180])->assertSessionHasErrors('planned_minutes');
        $s = $this->start($cashier, 'R03');
        $this->post("/pos/sessions/{$s->code}/extend", ['minutes' => 30])->assertSessionHasNoErrors();
        $this->post("/pos/sessions/{$s->code}/extend", ['minutes' => 60])->assertSessionHasErrors();
    }

    public function test_check_in_moves_preorder_to_the_session_and_credits_the_deposit(): void
    {
        $this->venue('2026-12-17 12:00:00');
        $member = $this->user();
        $r = app(ReservationService::class)->create($member, $this->table('V01'), Carbon::parse('2026-12-17 15:00', 'Asia/Jakarta'), 60, 4);
        app(ReservationService::class)->pay($r, 'qris_sim');
        $snack = Product::where('sku', 'like', 'SN-%')->first();
        $this->actingAs($member)->post("/bookings/{$r->code}/preorder", ['items' => [['product_id' => $snack->id, 'quantity' => 2]]])->assertSessionHasNoErrors();

        $this->shiftClock('+2 hours 40 minutes'); // 14:40, check-in window open
        $cashier = $this->cashierOnShift();
        $this->actingAs($cashier)->post("/pos/reservations/{$r->id}/check-in")->assertSessionHasNoErrors();
        $s = PlaySession::firstOrFail();
        $this->assertSame(Reservation::CHECKED_IN, $r->refresh()->status);
        $this->assertSame(1, Order::where('play_session_id', $s->id)->count());

        $this->shiftClock('+80 minutes');
        $this->post("/pos/sessions/{$s->code}/end");
        $preview = app(CheckoutService::class)->preview($s->refresh());
        $this->assertSame($r->prepaid_amount, $preview['bill']['prepaid_credit']);
        $this->assertSame(2 * $snack->price, $preview['bill']['fnb_amount']);
    }

    public function test_stock_cannot_be_oversold_and_removed_items_return_to_stock(): void
    {
        $this->venue(self::WEDNESDAY_2PM, 3);
        $cashier = $this->cashierOnShift();
        $s = $this->start($cashier);
        $p = Product::first();
        $this->post("/pos/sessions/{$s->code}/items", ['items' => [['product_id' => $p->id, 'quantity' => 4]]])->assertSessionHasErrors();
        $this->assertSame(3, $p->refresh()->stock);

        $this->post("/pos/sessions/{$s->code}/items", ['items' => [['product_id' => $p->id, 'quantity' => 2]]])->assertSessionHasNoErrors();
        $order = Order::firstOrFail();
        $this->delete("/pos/orders/{$order->id}/items/{$order->items()->first()->id}")->assertSessionHasNoErrors();
        $this->assertSame(3, $p->refresh()->stock);
        $this->assertSame($p->stock, (int) StockMovement::where('product_id', $p->id)->sum('quantity'));
    }

    public function test_shift_close_reconciles_cash_against_cash_payments(): void
    {
        $this->venue('2026-12-17 19:00:00');
        $cashier = $this->cashierOnShift(300000);
        $p = Product::first();
        $due = (int) (ceil(($p->price * 2 * 1.1) / 500) * 500);
        $this->actingAs($cashier)->post('/pos/counter', ['items' => [['product_id' => $p->id, 'quantity' => 2]], 'payments' => [['method' => 'cash', 'amount' => $due, 'tendered' => $due]]])->assertSessionHasNoErrors();

        $this->post('/pos/shift/close', ['counted_cash' => 300000 + $due - 1000, 'notes' => 'Short one note'])->assertSessionHasNoErrors();
        $shift = $cashier->shifts()->first();
        $this->assertSame(300000 + $due, $shift->expected_cash);
        $this->assertSame(-1000, $shift->variance);
        $this->assertNull($cashier->openShift());
    }
}
