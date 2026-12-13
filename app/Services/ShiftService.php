<?php

namespace App\Services;

use App\Exceptions\BusinessRuleException;
use App\Models\AuditLog;
use App\Models\Payment;
use App\Models\Shift;
use App\Models\User;
use Illuminate\Support\Facades\DB;

class ShiftService
{
    public function open(User $cashier, int $openingCash): Shift
    {
        return DB::transaction(function () use ($cashier, $openingCash) {
            User::whereKey($cashier->id)->lockForUpdate()->first();
            if ($cashier->openShift()) {
                throw new BusinessRuleException('You already have an open shift.', 'opening_cash');
            }
            $shift = Shift::create(['user_id' => $cashier->id, 'opened_at' => now(), 'opening_cash' => $openingCash]);
            AuditLog::record('shift.opened', $shift, ['opening_cash' => $openingCash]);

            return $shift;
        });
    }

    public function cashTaken(Shift $shift): int
    {
        return (int) Payment::where('method', 'cash')
            ->whereHas('invoice', fn ($q) => $q->where('shift_id', $shift->id)->where('status', 'paid'))
            ->sum('amount');
    }

    public function summary(Shift $shift): array
    {
        $invoices = $shift->invoices()->where('status', 'paid');
        $byMethod = Payment::whereHas('invoice', fn ($q) => $q->where('shift_id', $shift->id)->where('status', 'paid'))
            ->selectRaw('method, SUM(amount) as total, COUNT(*) as count')->groupBy('method')->get()
            ->mapWithKeys(fn ($r) => [$r->method => ['total' => (int) $r->total, 'count' => (int) $r->count]]);

        return [
            'invoices' => (clone $invoices)->count(),
            'revenue' => (int) (clone $invoices)->sum('total'),
            'by_method' => $byMethod,
            'expected_cash' => $shift->opening_cash + $this->cashTaken($shift),
        ];
    }

    public function close(Shift $shift, int $counted, ?string $notes): Shift
    {
        if (! $shift->isOpen()) {
            throw new BusinessRuleException('This shift is already closed.', 'counted_cash');
        }
        $expected = $shift->opening_cash + $this->cashTaken($shift);
        $shift->update([
            'closed_at' => now(), 'expected_cash' => $expected, 'counted_cash' => $counted,
            'variance' => $counted - $expected, 'notes' => $notes,
        ]);
        AuditLog::record('shift.closed', $shift, ['expected' => $expected, 'counted' => $counted]);

        return $shift;
    }

    public function requireOpen(User $cashier): Shift
    {
        return $cashier->openShift() ?? throw new BusinessRuleException('Open a shift before taking payments or starting tables.', 'shift');
    }
}
