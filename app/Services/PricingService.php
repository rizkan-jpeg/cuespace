<?php

namespace App\Services;

use App\Models\RateRule;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use RuntimeException;

/**
 * Prices table time minute by minute against rate rules.
 *
 * For each minute the active rule with the highest priority whose weekday and
 * time window contain that minute is used, so happy hours and peak rates can
 * overlap a base rate. Consecutive minutes on the same rule form a segment.
 */
class PricingService
{
    /** @var array<string, Collection<int, RateRule>> */
    private array $rules = [];

    /**
     * @param  array<int, array{0: Carbon, 1: Carbon}>  $intervals  played intervals
     * @return array{minutes:int, amount:int, segments:array<int, array{label:string, minutes:int, hourly_rate:int, amount:int, happy_hour:bool}>}
     */
    public function quoteIntervals(string $tableType, array $intervals, int $minimumMinutes = 0): array
    {
        $segments = [];
        $minutes = 0;
        $exact = 0.0;

        foreach ($intervals as [$from, $to]) {
            $cursor = $from->copy()->second(0);
            $count = (int) ceil($from->diffInSeconds($to, true) / 60);
            for ($i = 0; $i < $count; $i++) {
                $this->addMinute($tableType, $cursor, $segments, $exact);
                $cursor->addMinute();
                $minutes++;
            }
        }

        // Minimum charge: bill the shortfall at the last rule used.
        if ($minutes < $minimumMinutes) {
            $cursor = isset($intervals[count($intervals) - 1]) ? $intervals[count($intervals) - 1][1]->copy()->second(0) : now();
            while ($minutes < $minimumMinutes) {
                $this->addMinute($tableType, $cursor, $segments, $exact);
                $cursor->addMinute();
                $minutes++;
            }
        }

        foreach ($segments as &$s) {
            $s['amount'] = (int) round($s['amount']);
        }

        return [
            'minutes' => $minutes,
            'amount' => self::roundUp((int) round($exact)),
            'segments' => array_values($segments),
        ];
    }

    public function quote(string $tableType, Carbon $start, Carbon $end): array
    {
        return $this->quoteIntervals($tableType, [[$start, $end]]);
    }

    /** Effective hourly rate right now (for live displays). */
    public function currentRate(string $tableType, ?Carbon $at = null): RateRule
    {
        return $this->ruleFor($tableType, $at ?? now());
    }

    public static function roundUp(int $amount): int
    {
        $step = (int) config('cuespace.rounding', 500);

        return $step > 0 ? (int) (ceil($amount / $step) * $step) : $amount;
    }

    private function addMinute(string $type, Carbon $at, array &$segments, float &$exact): void
    {
        $rule = $this->ruleFor($type, $at);
        $perMinute = $rule->hourly_rate / 60;
        $exact += $perMinute;

        $last = array_key_last($segments);
        if ($last !== null && $segments[$last]['rule_id'] === $rule->id) {
            $segments[$last]['minutes']++;
            $segments[$last]['amount'] += $perMinute;

            return;
        }

        $segments[] = [
            'rule_id' => $rule->id,
            'label' => $rule->label,
            'starts_at' => $at->format('H:i'),
            'minutes' => 1,
            'hourly_rate' => $rule->hourly_rate,
            'amount' => $perMinute,
            'happy_hour' => $rule->is_happy_hour,
        ];
    }

    private function ruleFor(string $type, Carbon $at): RateRule
    {
        $this->rules[$type] ??= RateRule::where('table_type', $type)->where('is_active', true)
            ->orderByDesc('priority')->get();

        $time = $at->format('H:i:s');
        $day = $at->isoWeekday();

        foreach ($this->rules[$type] as $rule) {
            if (! in_array($day, $rule->days, true)) {
                continue;
            }
            $inWindow = match (true) {
                $rule->starts_at === $rule->ends_at => true, // same start and end = all day
                $rule->starts_at < $rule->ends_at => $time >= $rule->starts_at && $time < $rule->ends_at,
                default => $time >= $rule->starts_at || $time < $rule->ends_at, // window crosses midnight
            };
            if ($inWindow) {
                return $rule;
            }
        }

        throw new RuntimeException("No rate rule covers {$type} tables at {$at->toDateTimeString()}.");
    }

    public function flush(): void
    {
        $this->rules = [];
    }
}
