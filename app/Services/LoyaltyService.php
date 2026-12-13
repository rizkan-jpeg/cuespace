<?php

namespace App\Services;

use App\Exceptions\BusinessRuleException;
use App\Models\Invoice;
use App\Models\LoyaltyTransaction;
use App\Models\MembershipTier;
use App\Models\User;
use App\Notifications\CueNotification;

class LoyaltyService
{
    public function pointsFor(User $user, int $paidAmount): int
    {
        $base = intdiv($paidAmount, (int) config('cuespace.points_per_rupiah'));

        return (int) floor($base * ($user->tier?->points_multiplier ?? 1));
    }

    /** Must be called inside the checkout transaction. */
    public function earn(User $user, Invoice $invoice, ?int $amount = null): int
    {
        $points = $this->pointsFor($user, $amount ?? $invoice->total);
        if ($points <= 0) {
            return 0;
        }

        return $this->apply($user, $points, 'earn', "Points for {$invoice->number}", $invoice, countLifetime: true);
    }

    public function adjust(User $user, int $points, string $description): int
    {
        if ($points < 0 && $user->loyalty_points + $points < 0) {
            throw new BusinessRuleException('Adjustment would make the balance negative.', 'points');
        }

        return $this->apply($user, $points, 'adjustment', $description, null, countLifetime: $points > 0);
    }

    public function reverse(User $user, Invoice $invoice): void
    {
        if ($invoice->points_earned > 0) {
            $take = min($invoice->points_earned, $user->loyalty_points);
            $this->apply($user, -$take, 'reversal', "Reversal for {$invoice->number}", $invoice, countLifetime: false);
        }
    }

    private function apply(User $user, int $points, string $reason, string $description, ?Invoice $source, bool $countLifetime): int
    {
        $user->refresh();
        $user->loyalty_points += $points;
        if ($countLifetime && $points > 0) {
            $user->lifetime_points += $points;
        }

        $before = $user->membership_tier_id;
        $tier = MembershipTier::forPoints($user->lifetime_points);
        $user->membership_tier_id = $tier?->id;
        $user->save();

        LoyaltyTransaction::create([
            'user_id' => $user->id, 'points' => $points, 'balance_after' => $user->loyalty_points, 'reason' => $reason,
            'source_type' => $source?->getMorphClass(), 'source_id' => $source?->id, 'description' => $description,
        ]);

        if ($tier && $tier->id !== $before && $before !== null) {
            $user->notify(new CueNotification('system', "Welcome to {$tier->name}", "Your membership moved up to {$tier->name}. New perks apply from your next visit.", '/membership'));
        }

        return $points;
    }
}
