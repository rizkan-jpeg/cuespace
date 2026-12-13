<?php

namespace App\Services;

use App\Exceptions\BusinessRuleException;
use App\Models\PlaySession;
use App\Models\PoolTable;
use App\Models\Reservation;
use Illuminate\Support\Carbon;

class AvailabilityService
{
    public function openingWindow(Carbon $date): array
    {
        $day = $date->copy()->startOfDay();

        return [
            $day->copy()->addHours(config('cuespace.open_hour')),
            $day->copy()->addHours(config('cuespace.close_hour')),
        ];
    }

    /** Throws when the slot is outside hours or collides with a booking or a live session. */
    public function assertBookable(PoolTable $table, Carbon $start, Carbon $end, ?int $ignoreReservationId = null): void
    {
        if (! $table->is_active || $table->status === 'maintenance') {
            throw new BusinessRuleException("Table {$table->code} is not available for booking.", 'pool_table_id');
        }

        [$open, $close] = $this->openingWindow($start);
        if ($start->lt($open) || $end->gt($close)) {
            throw new BusinessRuleException('Bookings must fall within opening hours ('.$open->format('H:i').'–'.($close->isSameDay($open) ? $close->format('H:i') : '24:00').').', 'starts_at');
        }

        if ($this->conflictingReservation($table, $start, $end, $ignoreReservationId)) {
            throw new BusinessRuleException("Table {$table->code} is already booked for part of that time.", 'starts_at');
        }

        $session = $table->sessions()->whereIn('status', [PlaySession::RUNNING, PlaySession::PAUSED])->first();
        if ($session && $this->sessionExpectedEnd($session)->gt($start)) {
            throw new BusinessRuleException("Table {$table->code} is in play until at least ".$this->sessionExpectedEnd($session)->format('H:i').'.', 'starts_at');
        }
    }

    public function conflictingReservation(PoolTable $table, Carbon $start, Carbon $end, ?int $ignoreId = null): ?Reservation
    {
        return $table->reservations()->blocking()->overlapping($start, $end)
            ->when($ignoreId, fn ($q) => $q->whereKeyNot($ignoreId))
            ->orderBy('starts_at')->first();
    }

    public function sessionExpectedEnd(PlaySession $session): Carbon
    {
        $planned = $session->planned_minutes ?? config('cuespace.min_duration');
        $end = $session->started_at->copy()->addSeconds($planned * 60 + $session->paused_seconds);
        if ($session->status === PlaySession::PAUSED && $session->paused_at) {
            $end->addSeconds((int) $session->paused_at->diffInSeconds(now(), true));
        }

        return $end->max(now());
    }

    /**
     * Busy intervals per table for a day, used by the booking timeline.
     *
     * @return array<int, array<int, array{from:string, to:string, kind:string}>>
     */
    public function dayTimeline(Carbon $date): array
    {
        [$open, $close] = $this->openingWindow($date);
        $out = [];

        Reservation::query()->blocking()->overlapping($open, $close)->get(['pool_table_id', 'starts_at', 'ends_at'])
            ->each(function ($r) use (&$out) {
                $out[$r->pool_table_id][] = ['from' => $r->starts_at->toIso8601String(), 'to' => $r->ends_at->toIso8601String(), 'kind' => 'reserved'];
            });

        if ($date->isToday()) {
            PlaySession::whereIn('status', [PlaySession::RUNNING, PlaySession::PAUSED])->get()
                ->each(function ($s) use (&$out) {
                    $out[$s->pool_table_id][] = ['from' => $s->started_at->toIso8601String(), 'to' => $this->sessionExpectedEnd($s)->toIso8601String(), 'kind' => 'in_play'];
                });
        }

        return $out;
    }
}
