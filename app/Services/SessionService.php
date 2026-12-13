<?php

namespace App\Services;

use App\Exceptions\BusinessRuleException;
use App\Models\AuditLog;
use App\Models\Order;
use App\Models\PlaySession;
use App\Models\PoolTable;
use App\Models\Reservation;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * Table sessions: start → (pause ↔ resume)* → end. Starting marks the table
 * occupied; ending frees it and freezes the billed minutes and table amount.
 */
class SessionService
{
    public function __construct(
        private PricingService $pricing,
        private AvailabilityService $availability,
        private ShiftService $shifts,
    ) {}

    public function startWalkIn(PoolTable $table, User $cashier, ?User $customer, ?string $guestName, ?int $plannedMinutes): PlaySession
    {
        $shift = $this->shifts->requireOpen($cashier);

        return DB::transaction(function () use ($table, $cashier, $customer, $guestName, $plannedMinutes, $shift) {
            $t = $this->lockFree($table);
            $planned = $plannedMinutes ?: config('cuespace.min_duration');
            $next = $this->availability->conflictingReservation($t, now(), now()->addMinutes($planned));
            if ($next) {
                throw new BusinessRuleException("Table {$t->code} is booked from {$next->starts_at->format('H:i')} ({$next->code}). Pick a shorter time or another table.", 'planned_minutes');
            }

            return $this->open($t, $cashier, $shift->id, $customer, $guestName, $planned, null);
        });
    }

    public function checkIn(Reservation $reservation, User $cashier): PlaySession
    {
        $shift = $this->shifts->requireOpen($cashier);

        return DB::transaction(function () use ($reservation, $cashier, $shift) {
            $r = Reservation::whereKey($reservation->id)->lockForUpdate()->firstOrFail();
            if ($r->status !== Reservation::CONFIRMED) {
                throw new BusinessRuleException('Only confirmed bookings can be checked in.', 'reservation');
            }
            if (now()->lt($r->starts_at->copy()->subMinutes(30)) || now()->gt($r->ends_at)) {
                throw new BusinessRuleException('Check-in opens 30 minutes before the booked time.', 'reservation');
            }

            $t = $this->lockFree($r->table);
            $session = $this->open($t, $cashier, $shift->id, $r->user, null, (int) now()->diffInMinutes($r->ends_at, true), $r);
            $r->update(['status' => Reservation::CHECKED_IN]);
            Order::where('reservation_id', $r->id)->where('status', Order::OPEN)->update(['play_session_id' => $session->id]);

            return $session;
        });
    }

    public function pause(PlaySession $session, ?string $reason = null): PlaySession
    {
        return DB::transaction(function () use ($session, $reason) {
            $s = PlaySession::whereKey($session->id)->lockForUpdate()->firstOrFail();
            if ($s->status !== PlaySession::RUNNING) {
                throw new BusinessRuleException('Only a running session can be paused.', 'session');
            }
            $s->update(['status' => PlaySession::PAUSED, 'paused_at' => now()]);
            $s->pauses()->create(['paused_at' => now(), 'reason' => $reason]);
            AuditLog::record('session.paused', $s);

            return $s;
        });
    }

    public function resume(PlaySession $session): PlaySession
    {
        return DB::transaction(function () use ($session) {
            $s = PlaySession::whereKey($session->id)->lockForUpdate()->firstOrFail();
            if ($s->status !== PlaySession::PAUSED) {
                throw new BusinessRuleException('This session is not paused.', 'session');
            }
            $seconds = (int) $s->paused_at->diffInSeconds(now(), true);
            $s->pauses()->whereNull('resumed_at')->update(['resumed_at' => now()]);
            $s->update(['status' => PlaySession::RUNNING, 'paused_at' => null, 'paused_seconds' => $s->paused_seconds + $seconds]);
            AuditLog::record('session.resumed', $s, ['paused_seconds' => $seconds]);

            return $s;
        });
    }

    public function extend(PlaySession $session, int $minutes): PlaySession
    {
        if ($minutes < 15 || $minutes > 180) {
            throw new BusinessRuleException('Extend by 15 to 180 minutes.', 'minutes');
        }

        return DB::transaction(function () use ($session, $minutes) {
            // Lock the table first (same row new bookings lock) so a booking and an extension can't both pass their checks.
            PoolTable::whereKey($session->pool_table_id)->lockForUpdate()->first();
            $s = PlaySession::whereKey($session->id)->lockForUpdate()->firstOrFail();
            if (! $s->isActive()) {
                throw new BusinessRuleException('This session has ended.', 'minutes');
            }
            $currentEnd = $this->availability->sessionExpectedEnd($s);
            $newEnd = $currentEnd->copy()->addMinutes($minutes);
            $next = $this->availability->conflictingReservation($s->table, $currentEnd, $newEnd, $s->reservation_id);
            if ($next) {
                throw new BusinessRuleException("Can't extend past {$next->starts_at->format('H:i')}: table is booked ({$next->code}).", 'minutes');
            }
            $s->update(['planned_minutes' => ($s->planned_minutes ?? 0) + $minutes]);
            AuditLog::record('session.extended', $s, ['minutes' => $minutes]);

            return $s;
        });
    }

    /** Stops the clock and frees the table. Billing happens at checkout. */
    public function end(PlaySession $session, ?Carbon $at = null): PlaySession
    {
        return DB::transaction(function () use ($session, $at) {
            $s = PlaySession::whereKey($session->id)->lockForUpdate()->firstOrFail();
            if (! $s->isActive()) {
                throw new BusinessRuleException('This session has already ended.', 'session');
            }
            $at ??= now();
            if ($s->status === PlaySession::PAUSED) {
                $s->paused_seconds += (int) $s->paused_at->diffInSeconds($at, true);
                $s->pauses()->whereNull('resumed_at')->update(['resumed_at' => $at]);
            }
            $s->forceFill(['status' => PlaySession::ENDED, 'ended_at' => $at, 'paused_at' => null])->save();

            $price = $this->price($s);
            $s->update(['billed_minutes' => $price['minutes'], 'table_amount' => $price['amount']]);
            PoolTable::whereKey($s->pool_table_id)->update(['status' => 'available']);
            AuditLog::record('session.ended', $s, ['minutes' => $price['minutes'], 'amount' => $price['amount']]);

            return $s->fresh();
        });
    }

    /** Pricing over the intervals actually played (pauses excluded). */
    public function price(PlaySession $s, ?Carbon $until = null): array
    {
        $until ??= $s->ended_at ?? ($s->status === PlaySession::PAUSED ? $s->paused_at : now());
        $intervals = [];
        $cursor = $s->started_at->copy();
        foreach ($s->pauses()->orderBy('paused_at')->get() as $p) {
            if ($p->paused_at->gt($until)) {
                break;
            }
            if ($p->paused_at->gt($cursor)) {
                $intervals[] = [$cursor->copy(), $p->paused_at->copy()];
            }
            $cursor = ($p->resumed_at ?? $until)->copy();
        }
        if ($until->gt($cursor)) {
            $intervals[] = [$cursor, $until->copy()];
        }

        return $this->pricing->quoteIntervals($s->table->type, $intervals, (int) config('cuespace.minimum_billed_minutes'));
    }

    private function lockFree(PoolTable $table): PoolTable
    {
        $t = PoolTable::whereKey($table->id)->lockForUpdate()->firstOrFail();
        if (! $t->is_active || $t->status === 'maintenance') {
            throw new BusinessRuleException("Table {$t->code} is under maintenance.", 'table');
        }
        if ($t->status === 'occupied' || $t->sessions()->whereIn('status', [PlaySession::RUNNING, PlaySession::PAUSED])->exists()) {
            throw new BusinessRuleException("Table {$t->code} is already in play.", 'table');
        }

        return $t;
    }

    private function open(PoolTable $t, User $cashier, int $shiftId, ?User $customer, ?string $guest, ?int $planned, ?Reservation $r): PlaySession
    {
        $session = PlaySession::create([
            'code' => Code::make('SES'), 'pool_table_id' => $t->id, 'reservation_id' => $r?->id,
            'customer_id' => $customer?->id, 'guest_name' => $customer ? null : ($guest ?: null),
            'opened_by' => $cashier->id, 'shift_id' => $shiftId, 'status' => PlaySession::RUNNING,
            'started_at' => now(), 'planned_minutes' => $planned,
        ]);
        $t->update(['status' => 'occupied']);
        AuditLog::record('session.started', $session, ['table' => $t->code, 'reservation' => $r?->code]);

        return $session;
    }
}
