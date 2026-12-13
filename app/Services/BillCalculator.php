<?php

namespace App\Services;

use App\Exceptions\BusinessRuleException;
use App\Models\Promo;
use App\Models\User;

/**
 * Pure bill math shared by reservation prepayment, session checkout and counter sales.
 * Order: member discount → promo → tax → rounding → prepaid credit.
 */
class BillCalculator
{
    /**
     * @return array{table_amount:int, fnb_amount:int, other_amount:int, subtotal:int, member_discount:int,
     *               promo_discount:int, tax_amount:int, gross:int, prepaid_credit:int, total:int, promo_error:?string}
     */
    public function calculate(int $table, int $fnb, int $other = 0, ?User $customer = null, ?Promo $promo = null, int $prepaid = 0, bool $strictPromo = true): array
    {
        $tier = $customer?->tier;
        $memberTable = $tier ? intdiv($table * $tier->table_discount_percent, 100) : 0;
        $memberFnb = $tier ? intdiv($fnb * $tier->fnb_discount_percent, 100) : 0;
        $member = $memberTable + $memberFnb;

        $promoDiscount = 0;
        $promoError = null;
        if ($promo) {
            $base = match ($promo->applies_to) {
                'table' => $table - $memberTable,
                'fnb' => $fnb - $memberFnb,
                default => $table + $fnb + $other - $member,
            };
            $promoError = $promo->unavailableReason()
                ?? ($base <= 0 ? 'This promo does not apply to anything on this bill.' : null)
                ?? ($base < $promo->min_spend ? 'Minimum spend for this promo is Rp'.number_format($promo->min_spend, 0, ',', '.').'.' : null);

            if ($promoError === null) {
                $promoDiscount = $promo->type === 'percent' ? intdiv($base * $promo->value, 100) : min($promo->value, $base);
                if ($promo->max_discount) {
                    $promoDiscount = min($promoDiscount, $promo->max_discount);
                }
            } elseif ($strictPromo) {
                throw new BusinessRuleException($promoError, 'promo_code');
            }
        }

        $subtotal = $table + $fnb + $other;
        $taxable = max(0, $subtotal - $member - $promoDiscount);
        $tax = (int) round($taxable * config('cuespace.tax_percent') / 100);
        $gross = PricingService::roundUp($taxable + $tax);
        $credit = min($prepaid, $gross);

        return [
            'table_amount' => $table, 'fnb_amount' => $fnb, 'other_amount' => $other, 'subtotal' => $subtotal,
            'member_discount' => $member, 'promo_discount' => $promoDiscount, 'tax_amount' => $tax,
            'gross' => $gross, 'prepaid_credit' => $credit, 'total' => $gross - $credit, 'promo_error' => $promoError,
        ];
    }
}
