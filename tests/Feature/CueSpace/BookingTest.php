<?php

namespace Tests\Feature\CueSpace;

use App\Models\Invoice;
use App\Models\Reservation;
use App\Services\ReservationService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\TestCase;

class BookingTest extends TestCase
{
    use RefreshDatabase;

    private function book($user, string $start, int $minutes = 120, string $table = 'R01')
    {
        return $this->actingAs($user)->post('/bookings', [
            'pool_table_id' => $this->table($table)->id, 'starts_at' => Carbon::parse($start, 'Asia/Jakarta')->toIso8601String(),
            'duration_minutes' => $minutes, 'party_size' => 2,
        ]);
    }

    public function test_member_books_pays_and_gets_a_confirmed_reservation(): void
    {
        $this->venue();
        $m = $this->user();
        $this->book($m, '2026-12-17 19:00')->assertRedirect()->assertSessionHasNoErrors();
        $r = Reservation::firstOrFail();
        $this->assertSame(Reservation::PENDING, $r->status);
        $this->assertSame(80000, $r->quoted_amount);

        $this->post("/bookings/{$r->code}/pay", ['method' => 'qris_sim'])->assertSessionHasNoErrors();
        $r->refresh();
        $this->assertSame(Reservation::CONFIRMED, $r->status);
        $this->assertSame(88000, $r->prepaid_amount); // + 10% PB1
        $this->assertSame(1, Invoice::where('type', 'reservation_prepay')->where('status', 'paid')->count());
        $this->assertDatabaseCount('notifications', 1);
    }

    public function test_overlapping_booking_on_the_same_table_is_rejected(): void
    {
        $this->venue();
        $this->book($this->user(), '2026-12-17 19:00');
        $this->book($this->user(), '2026-12-17 20:00')->assertSessionHasErrors('starts_at');
        $this->book($this->user(), '2026-12-17 21:00')->assertSessionHasNoErrors(); // touching edge is fine
        $this->assertSame(2, Reservation::count());
    }

    public function test_expired_hold_releases_the_slot(): void
    {
        $this->venue();
        $this->book($this->user(), '2026-12-17 19:00');
        $this->shiftClock('+16 minutes');
        $this->book($this->user(), '2026-12-17 19:00')->assertSessionHasNoErrors();

        [$expired] = app(ReservationService::class)->sweep();
        $this->assertSame(1, $expired);
        $this->assertSame(1, Reservation::where('status', Reservation::EXPIRED)->count());
    }

    public function test_booking_rules_hours_slots_lead_time_window_and_limit(): void
    {
        $this->venue();
        $m = $this->user();
        $this->book($m, '2026-12-17 09:00')->assertSessionHasErrors('starts_at');      // before opening
        $this->book($m, '2026-12-17 23:00', 120)->assertSessionHasErrors('starts_at'); // past closing
        $this->book($m, '2026-12-17 19:15')->assertSessionHasErrors('starts_at');      // off the 30-min grid
        $this->book($m, '2026-12-16 14:00')->assertSessionHasErrors('starts_at');      // inside lead time
        $this->book($m, '2026-12-30 19:00')->assertSessionHasErrors('starts_at');      // beyond Classic 7-day window
        $this->book($m, '2026-12-17 19:00', 20)->assertSessionHasErrors('duration_minutes');

        foreach (['R01', 'R02', 'R03'] as $t) {
            $this->book($m, '2026-12-18 12:00', 60, $t)->assertSessionHasNoErrors();
        }
        $this->book($m, '2026-12-18 12:00', 60, 'R04')->assertSessionHasErrors('starts_at'); // 3 upcoming max
    }

    public function test_maintenance_table_cannot_be_booked(): void
    {
        $this->venue();
        $this->table('R02')->update(['status' => 'maintenance']);
        $this->book($this->user(), '2026-12-17 19:00', 60, 'R02')->assertSessionHasErrors();
    }

    public function test_free_cancellation_refunds_and_late_cancellation_is_refused(): void
    {
        $this->venue();
        $m = $this->user();
        $this->book($m, '2026-12-17 19:00');
        $r = Reservation::firstOrFail();
        $this->post("/bookings/{$r->code}/pay", ['method' => 'card_sim']);
        $this->post("/bookings/{$r->code}/cancel")->assertSessionHasNoErrors();
        $this->assertSame(Reservation::CANCELLED, $r->refresh()->status);
        $this->assertSame('refunded', Invoice::where('reservation_id', $r->id)->value('status'));

        $this->book($m, '2026-12-16 17:00', 60);
        $late = Reservation::latest('id')->first();
        $this->post("/bookings/{$late->code}/pay", ['method' => 'card_sim']);
        $this->shiftClock('+61 minutes'); // 15:01, start 17:00 → inside the 2h window
        $this->post("/bookings/{$late->code}/cancel")->assertSessionHasErrors();
    }

    public function test_members_cannot_see_or_act_on_someone_elses_booking(): void
    {
        $this->venue();
        $this->book($owner = $this->user(), '2026-12-17 19:00');
        $r = Reservation::firstOrFail();
        $other = $this->user();
        $this->actingAs($other)->get("/bookings/{$r->code}")->assertNotFound();
        $this->actingAs($other)->post("/bookings/{$r->code}/pay", ['method' => 'qris_sim'])->assertNotFound();
        $this->actingAs($other)->post("/bookings/{$r->code}/cancel")->assertNotFound();
        $this->assertSame(Reservation::PENDING, $r->refresh()->status);
    }

    public function test_no_show_after_grace_period_forfeits_the_deposit(): void
    {
        $this->venue();
        $this->book($this->user(), '2026-12-16 15:00', 60);
        $r = Reservation::firstOrFail();
        $this->post("/bookings/{$r->code}/pay", ['method' => 'qris_sim']);
        $this->shiftClock('+1 hour 21 minutes');
        [, $noShows] = app(ReservationService::class)->sweep();
        $this->assertSame(1, $noShows);
        $this->assertSame(Reservation::NO_SHOW, $r->refresh()->status);
        $this->assertSame('paid', Invoice::where('reservation_id', $r->id)->value('status'));
    }
}
