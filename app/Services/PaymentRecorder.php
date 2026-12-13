<?php

namespace App\Services;

use App\Exceptions\BusinessRuleException;
use App\Models\Invoice;
use App\Models\Payment;

/** Validates and records simulated payments (supports split bills). */
class PaymentRecorder
{
    /**
     * @param  array<int, array{method:string, amount:int, tendered?:int|null, payer_label?:string|null}>  $payments
     * @return array<int, array<string, mixed>> normalised payment rows
     */
    public function validate(int $due, array $payments): array
    {
        if ($due === 0) {
            return [];
        }
        if (! $payments) {
            throw new BusinessRuleException('Add at least one payment.', 'payments');
        }

        $rows = [];
        $sum = 0;
        foreach ($payments as $i => $p) {
            $method = (string) ($p['method'] ?? '');
            $amount = (int) ($p['amount'] ?? 0);
            if (! array_key_exists($method, config('cuespace.payment_methods'))) {
                throw new BusinessRuleException('Unknown payment method.', "payments.$i.method");
            }
            if ($amount <= 0) {
                throw new BusinessRuleException('Each payment needs an amount above zero.', "payments.$i.amount");
            }
            $tendered = null;
            $change = 0;
            if ($method === 'cash') {
                $tendered = (int) ($p['tendered'] ?? $amount);
                if ($tendered < $amount) {
                    throw new BusinessRuleException('Cash tendered is less than the amount.', "payments.$i.tendered");
                }
                $change = $tendered - $amount;
            }
            $sum += $amount;
            $rows[] = ['method' => $method, 'amount' => $amount, 'tendered' => $tendered, 'change_due' => $change, 'payer_label' => $p['payer_label'] ?? null];
        }

        if ($sum !== $due) {
            throw new BusinessRuleException('Payments add up to Rp'.number_format($sum, 0, ',', '.').' but Rp'.number_format($due, 0, ',', '.').' is due.', 'payments');
        }

        return $rows;
    }

    public function record(Invoice $invoice, array $rows): void
    {
        foreach ($rows as $row) {
            Payment::create($row + ['invoice_id' => $invoice->id, 'reference' => Code::make(strtoupper(substr($row['method'], 0, 3)), 8)]);
        }
    }
}
