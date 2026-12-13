<?php

namespace App\Services;

use App\Exceptions\BusinessRuleException;
use App\Models\AuditLog;
use App\Models\Invoice;
use App\Models\Order;
use App\Models\PoolTable;
use App\Models\Reservation;
use App\Models\User;
use App\Notifications\CueNotification;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

class ReservationService
{
    public function __construct(
        private PricingService $pricing,
        private AvailabilityService $availability,
        private BillCalculator $bills,
        private PaymentRecorder $payments,
        private OrderService $orders,
    ) {}

    /** Price preview for the booking form. */
    public function quote(User $user, PoolTable $table, Carbon $start, int $minutes): array
    {
        $end = $start->copy()->addMinutes($minutes);
        $price = $this->pricing->quote($table->type, $start, $end);
        $bill = $this->bills->calculate($price['amount'], 0, 0, $user);

        return ['pricing' => $price, 'bill' => $bill, 'ends_at' => $end->toIso8601String()];
    }

    public function create(User $user, PoolTable $table, Carbon $start, int $minutes, int $partySize, ?string $notes = null): Reservation
    {
        $this->assertWindow($user, $start, $minutes);
        $end = $start->copy()->addMinutes($minutes);

        $active = $user->reservations()->blocking()->where('ends_at', '>', now())->count();
        if ($active >= 3) {
            throw new BusinessRuleException('You can hold at most 3 upcoming bookings at a time.', 'starts_at');
        }

        return DB::transaction(function () use ($user, $table, $start, $end, $minutes, $partySize, $notes) {
            // Serialise bookings per table: lock the table row, then re-check overlaps.
            $locked = PoolTable::whereKey($table->id)->lockForUpdate()->firstOrFail();
            $this->availability->assertBookable($locked, $start, $end);

            if ($partySize > $locked->capacity) {
                throw new BusinessRuleException("Table {$locked->code} seats up to {$locked->capacity} players.", 'party_size');
            }

            $price = $this->pricing->quote($locked->type, $start, $end);
            $bill = $this->bills->calculate($price['amount'], 0, 0, $user);

            $reservation = Reservation::create([
                'code' => Code::make('RSV'), 'user_id' => $user->id, 'pool_table_id' => $locked->id,
                'starts_at' => $start, 'ends_at' => $end, 'duration_minutes' => $minutes, 'party_size' => $partySize,
                'status' => Reservation::PENDING, 'quoted_amount' => $price['amount'],
                'discount_amount' => $bill['member_discount'], 'prepaid_amount' => 0,
                'hold_expires_at' => now()->addMinutes(config('cuespace.payment_hold_minutes')), 'notes' => $notes,
            ]);

            AuditLog::record('reservation.created', $reservation, ['table' => $locked->code, 'starts_at' => $start->toDateTimeString()]);

            return $reservation;
        });
    }

    /** Simulated payment of the reservation (table time incl. member discount and tax). */
    public function pay(Reservation $reservation, string $method): Invoice
    {
        return DB::transaction(function () use ($reservation, $method) {
            $r = Reservation::whereKey($reservation->id)->lockForUpdate()->firstOrFail();
            if ($r->status !== Reservation::PENDING) {
                throw new BusinessRuleException('This booking is not awaiting payment.', 'method');
            }
            if ($r->hold_expires_at->isPast()) {
                $r->update(['status' => Reservation::EXPIRED]);
                throw new BusinessRuleException('The payment window for this booking has expired. Please book again.', 'method');
            }

            $bill = $this->bills->calculate($r->quoted_amount, 0, 0, $r->user);
            $rows = $this->payments->validate($bill['total'], [['method' => $method, 'amount' => $bill['total']]]);

            $invoice = Invoice::create([
                'number' => Code::invoiceNumber(now()), 'type' => 'reservation_prepay', 'customer_id' => $r->user_id,
                'reservation_id' => $r->id, 'customer_name' => $r->user->name,
                'table_amount' => $bill['table_amount'], 'subtotal' => $bill['subtotal'],
                'member_discount' => $bill['member_discount'], 'tax_amount' => $bill['tax_amount'], 'total' => $bill['total'],
                'status' => 'paid', 'paid_at' => now(),
                'lines' => [['label' => "Table {$r->table->code} · {$r->starts_at->format('D d M H:i')}–{$r->ends_at->format('H:i')}", 'amount' => $bill['table_amount']]],
            ]);
            $this->payments->record($invoice, $rows);

            $r->update(['status' => Reservation::CONFIRMED, 'prepaid_amount' => $bill['total'], 'hold_expires_at' => null]);
            $r->user->notify(new CueNotification('reservation', 'Booking confirmed', "Table {$r->table->code} on {$r->starts_at->format('D d M, H:i')} is yours. Show code {$r->code} at the counter.", "/bookings/{$r->code}"));

            return $invoice;
        });
    }

    /** @param  'customer'|'staff'  $by */
    public function cancel(Reservation $reservation, User $actor, string $by, ?string $reason = null): void
    {
        DB::transaction(function () use ($reservation, $actor, $by, $reason) {
            $r = Reservation::whereKey($reservation->id)->lockForUpdate()->firstOrFail();
            if (! in_array($r->status, [Reservation::PENDING, Reservation::CONFIRMED], true)) {
                throw new BusinessRuleException('Only pending or confirmed bookings can be cancelled.', 'reason');
            }

            $freeUntil = $r->starts_at->copy()->subHours(config('cuespace.free_cancel_hours'));
            if ($by === 'customer' && $r->status === Reservation::CONFIRMED && now()->gt($freeUntil)) {
                throw new BusinessRuleException('Bookings can be cancelled online up to '.config('cuespace.free_cancel_hours').' hours before start. Please contact the venue.', 'reason');
            }

            // Refund simulated prepayment.
            $r->invoices()->where('type', 'reservation_prepay')->where('status', 'paid')->get()
                ->each(fn (Invoice $i) => $i->update(['status' => 'refunded', 'voided_at' => now(), 'void_reason' => 'Booking cancelled']));

            $r->orders()->where('status', Order::OPEN)->get()->each(fn (Order $o) => $this->orders->cancel($o, $actor, "Booking {$r->code} cancelled"));

            $r->update(['status' => Reservation::CANCELLED, 'cancelled_at' => now(), 'cancel_reason' => $reason, 'prepaid_amount' => 0]);
            AuditLog::record('reservation.cancelled', $r, ['by' => $by, 'reason' => $reason]);

            if ($by === 'staff') {
                $r->user->notify(new CueNotification('reservation', 'Booking cancelled by the venue', "Your booking {$r->code} was cancelled".($reason ? ": {$reason}" : '.').' Any prepayment has been refunded (simulated).', "/bookings/{$r->code}"));
            }
        });
    }

    /** Housekeeping: release unpaid holds and mark no-shows. Returns [expired, noShows]. */
    public function sweep(): array
    {
        $expired = Reservation::where('status', Reservation::PENDING)->where('hold_expires_at', '<', now())->get();
        foreach ($expired as $r) {
            DB::transaction(function () use ($r) {
                $r->orders()->where('status', Order::OPEN)->get()->each(fn (Order $o) => $this->orders->cancel($o, null, "Hold for {$r->code} expired"));
                $r->update(['status' => Reservation::EXPIRED]);
            });
        }

        $noShows = Reservation::where('status', Reservation::CONFIRMED)
            ->where('starts_at', '<', now()->subMinutes(config('cuespace.no_show_grace_minutes')))->get();
        foreach ($noShows as $r) {
            DB::transaction(function () use ($r) {
                $r->orders()->where('status', Order::OPEN)->get()->each(fn (Order $o) => $this->orders->cancel($o, null, "No-show {$r->code}"));
                $r->update(['status' => Reservation::NO_SHOW]);
                $r->user->notify(new CueNotification('reservation', 'Missed booking', "We held table {$r->table->code} for {$r->code} but you did not check in. The prepayment is not refundable.", "/bookings/{$r->code}"));
            });
        }

        return [$expired->count(), $noShows->count()];
    }

    private function assertWindow(User $user, Carbon $start, int $minutes): void
    {
        if ($minutes < config('cuespace.min_duration') || $minutes > config('cuespace.max_duration') || $minutes % config('cuespace.slot_minutes') !== 0) {
            throw new BusinessRuleException('Choose a duration between 1 and 4 hours in 30-minute steps.', 'duration_minutes');
        }
        if ($start->minute % config('cuespace.slot_minutes') !== 0) {
            throw new BusinessRuleException('Start times are on the hour or half hour.', 'starts_at');
        }
        if ($start->lt(now()->addMinutes(config('cuespace.min_lead_minutes')))) {
            throw new BusinessRuleException('Bookings need to start at least '.config('cuespace.min_lead_minutes').' minutes from now.', 'starts_at');
        }
        $window = $user->tier?->booking_window_days ?? 7;
        if ($start->gt(now()->addDays($window)->endOfDay())) {
            throw new BusinessRuleException("Your membership lets you book up to {$window} days ahead.", 'starts_at');
        }
    }
}
