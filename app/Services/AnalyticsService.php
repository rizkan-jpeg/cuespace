<?php

namespace App\Services;

use App\Models\Invoice;
use App\Models\OrderItem;
use App\Models\Payment;
use App\Models\PlaySession;
use App\Models\PoolTable;
use App\Models\Reservation;
use App\Models\Shift;
use App\Models\User;
use Carbon\CarbonPeriod;
use Illuminate\Support\Carbon;

/**
 * Owner analytics, computed from invoices, sessions and orders at request time.
 * Time bucketing happens in PHP so the same code runs on SQLite and MySQL.
 *
 * Revenue recognition: a booking prepayment is a deposit. It becomes revenue
 * when the visit is checked out (the session invoice carries it as
 * prepaid_credit) or when the guest does not show up (forfeited deposit).
 * Refunded and void invoices never count.
 */
class AnalyticsService
{
    public function range(?string $from, ?string $to, string $preset = '30d'): array
    {
        $end = $to ? Carbon::parse($to)->endOfDay() : now()->endOfDay();
        $start = $from ? Carbon::parse($from)->startOfDay() : match ($preset) {
            '7d' => $end->copy()->subDays(6)->startOfDay(),
            '90d' => $end->copy()->subDays(89)->startOfDay(),
            'mtd' => $end->copy()->startOfMonth(),
            default => $end->copy()->subDays(29)->startOfDay(),
        };
        if ($start->gt($end)) {
            [$start, $end] = [$end->copy()->startOfDay(), $start->copy()->endOfDay()];
        }
        $days = (int) $start->diffInDays($end) + 1;

        return [$start, $end, $start->copy()->subDays($days), $start->copy()->subSecond()];
    }

    public function overview(Carbon $from, Carbon $to, Carbon $prevFrom, Carbon $prevTo): array
    {
        $cur = $this->kpis($from, $to);
        $prev = $this->kpis($prevFrom, $prevTo);
        $kpis = [];
        foreach ($cur as $key => $value) {
            $kpis[$key] = ['value' => $value, 'previous' => $prev[$key], 'change' => $prev[$key] ? round(($value - $prev[$key]) / $prev[$key] * 100, 1) : null];
        }

        return [
            'kpis' => $kpis,
            'revenue_series' => $this->revenueSeries($from, $to),
            'occupancy_series' => $this->occupancySeries($from, $to),
            'heatmap' => $this->peakHours($from, $to),
            'top_products' => $this->topProducts($from, $to),
            'by_table' => $this->byTable($from, $to),
            'staff' => $this->staffPerformance($from, $to),
            'reservations' => $this->reservationStats($from, $to),
            'payment_mix' => $this->paymentMix($from, $to),
        ];
    }

    /** Paid invoices that count as revenue in the window. */
    public function revenueInvoices(Carbon $from, Carbon $to)
    {
        return Invoice::paidBetween($from, $to)->where(fn ($q) => $q
            ->where('type', '!=', 'reservation_prepay')
            ->orWhereHas('reservation', fn ($r) => $r->where('status', Reservation::NO_SHOW)));
    }

    public function kpis(Carbon $from, Carbon $to): array
    {
        $inv = $this->revenueInvoices($from, $to);
        $revenue = (int) (clone $inv)->sum('total') + (int) (clone $inv)->sum('prepaid_credit');
        $sessions = PlaySession::where('status', PlaySession::ENDED)->whereBetween('ended_at', [$from, $to]);
        $count = (clone $sessions)->count();
        $minutes = (int) (clone $sessions)->sum('billed_minutes');
        $visits = (clone $inv)->whereIn('type', ['session', 'counter'])->count();

        return [
            'revenue' => $revenue,
            'table_revenue' => (int) (clone $inv)->sum('table_amount'),
            'fnb_revenue' => (int) (clone $inv)->sum('fnb_amount'),
            'sessions' => $count,
            'avg_session_minutes' => $count ? (int) round($minutes / $count) : 0,
            'occupancy' => $this->occupancyRate($minutes, $from, $to),
            'avg_ticket' => $visits ? (int) round(((clone $inv)->whereIn('type', ['session', 'counter'])->sum('total') + (clone $inv)->whereIn('type', ['session', 'counter'])->sum('prepaid_credit')) / $visits) : 0,
            'new_members' => User::where('role', 'customer')->whereBetween('created_at', [$from, $to])->count(),
        ];
    }

    public function occupancyRate(int $playedMinutes, Carbon $from, Carbon $to): float
    {
        $open = (config('cuespace.close_hour') - config('cuespace.open_hour')) * 60;
        $days = (int) $from->copy()->startOfDay()->diffInDays($to->copy()->startOfDay()) + 1;
        $capacity = PoolTable::where('is_active', true)->count() * $open * $days;

        return $capacity ? round($playedMinutes / $capacity * 100, 1) : 0.0;
    }

    public function revenueSeries(Carbon $from, Carbon $to): array
    {
        $buckets = [];
        foreach (CarbonPeriod::create($from->copy()->startOfDay(), $to->copy()->startOfDay()) as $d) {
            $buckets[$d->toDateString()] = ['date' => $d->toDateString(), 'table' => 0, 'fnb' => 0, 'other' => 0, 'total' => 0];
        }
        $this->revenueInvoices($from, $to)->get(['paid_at', 'table_amount', 'fnb_amount', 'other_amount', 'total', 'prepaid_credit'])
            ->each(function ($i) use (&$buckets) {
                $k = $i->paid_at->toDateString();
                if (! isset($buckets[$k])) {
                    return;
                }
                $buckets[$k]['table'] += $i->table_amount;
                $buckets[$k]['fnb'] += $i->fnb_amount;
                $buckets[$k]['other'] += $i->other_amount;
                $buckets[$k]['total'] += $i->total + $i->prepaid_credit;
            });

        return array_values($buckets);
    }

    public function occupancySeries(Carbon $from, Carbon $to): array
    {
        $buckets = [];
        foreach (CarbonPeriod::create($from->copy()->startOfDay(), $to->copy()->startOfDay()) as $d) {
            $buckets[$d->toDateString()] = 0;
        }
        PlaySession::where('status', PlaySession::ENDED)->whereBetween('ended_at', [$from, $to])->get(['ended_at', 'billed_minutes'])
            ->each(function ($s) use (&$buckets) {
                $k = $s->ended_at->toDateString();
                if (isset($buckets[$k])) {
                    $buckets[$k] += $s->billed_minutes;
                }
            });
        $tables = max(1, PoolTable::where('is_active', true)->count());
        $open = (config('cuespace.close_hour') - config('cuespace.open_hour')) * 60;

        return collect($buckets)->map(fn ($m, $d) => ['date' => $d, 'occupancy' => round($m / ($tables * $open) * 100, 1)])->values()->all();
    }

    /** Played minutes per weekday (1–7) × hour, spread across the hours each session covered. */
    public function peakHours(Carbon $from, Carbon $to): array
    {
        $grid = [];
        for ($d = 1; $d <= 7; $d++) {
            for ($h = config('cuespace.open_hour'); $h < config('cuespace.close_hour'); $h++) {
                $grid[$d][$h] = 0;
            }
        }
        PlaySession::where('status', PlaySession::ENDED)->whereBetween('started_at', [$from, $to])->get(['started_at', 'ended_at'])
            ->each(function ($s) use (&$grid) {
                $cursor = $s->started_at->copy();
                while ($cursor->lt($s->ended_at)) {
                    $slotEnd = $cursor->copy()->addHour()->startOfHour()->min($s->ended_at);
                    $d = $cursor->isoWeekday();
                    $h = $cursor->hour;
                    if (isset($grid[$d][$h])) {
                        $grid[$d][$h] += (int) $cursor->diffInMinutes($slotEnd, true);
                    }
                    $cursor = $slotEnd;
                }
            });

        $out = [];
        foreach ($grid as $d => $hours) {
            foreach ($hours as $h => $m) {
                $out[] = ['day' => $d, 'hour' => $h, 'minutes' => $m];
            }
        }

        return $out;
    }

    public function topProducts(Carbon $from, Carbon $to, int $limit = 8): array
    {
        return OrderItem::query()
            ->join('orders', 'orders.id', '=', 'order_items.order_id')
            ->join('products', 'products.id', '=', 'order_items.product_id')
            ->join('product_categories', 'product_categories.id', '=', 'products.product_category_id')
            ->where('orders.status', 'billed')
            ->whereBetween('order_items.created_at', [$from, $to])
            ->groupBy('order_items.product_id', 'order_items.product_name', 'product_categories.name')
            ->selectRaw('order_items.product_id, order_items.product_name as name, product_categories.name as category, SUM(order_items.quantity) as quantity, SUM(order_items.line_total) as revenue, SUM(order_items.quantity * products.cost) as cost')
            ->orderByDesc('revenue')->limit($limit)->get()
            ->map(fn ($r) => ['name' => $r->name, 'category' => $r->category, 'quantity' => (int) $r->quantity, 'revenue' => (int) $r->revenue, 'margin' => (int) $r->revenue - (int) $r->cost])
            ->all();
    }

    public function byTable(Carbon $from, Carbon $to): array
    {
        $open = (config('cuespace.close_hour') - config('cuespace.open_hour')) * 60;
        $days = (int) $from->copy()->startOfDay()->diffInDays($to->copy()->startOfDay()) + 1;
        $stats = PlaySession::where('status', PlaySession::ENDED)->whereBetween('ended_at', [$from, $to])
            ->groupBy('pool_table_id')->selectRaw('pool_table_id, COUNT(*) as sessions, SUM(billed_minutes) as minutes, SUM(table_amount) as revenue')
            ->get()->keyBy('pool_table_id');

        return PoolTable::orderBy('code')->get()->map(fn ($t) => [
            'code' => $t->code, 'type' => $t->type, 'sessions' => (int) ($stats[$t->id]->sessions ?? 0),
            'revenue' => (int) ($stats[$t->id]->revenue ?? 0),
            'occupancy' => round((int) ($stats[$t->id]->minutes ?? 0) / ($open * $days) * 100, 1),
        ])->all();
    }

    public function staffPerformance(Carbon $from, Carbon $to): array
    {
        $inv = Invoice::paidBetween($from, $to)->whereNotNull('cashier_id')->groupBy('cashier_id')
            ->selectRaw('cashier_id, COUNT(*) as invoices, SUM(total + prepaid_credit) as revenue, SUM(fnb_amount) as fnb')->get()->keyBy('cashier_id');
        $sessions = PlaySession::whereBetween('started_at', [$from, $to])->groupBy('opened_by')
            ->selectRaw('opened_by, COUNT(*) as c')->pluck('c', 'opened_by');
        $shifts = Shift::whereNotNull('closed_at')->whereBetween('opened_at', [$from, $to])->get()->groupBy('user_id');

        return User::whereIn('role', ['cashier', 'admin'])->orderBy('name')->get()->map(function ($u) use ($inv, $sessions, $shifts) {
            $s = $shifts->get($u->id, collect());
            $hours = $s->sum(fn ($x) => $x->opened_at->diffInMinutes($x->closed_at, true)) / 60;
            $revenue = (int) ($inv[$u->id]->revenue ?? 0);

            return [
                'name' => $u->name, 'role' => $u->role->value, 'invoices' => (int) ($inv[$u->id]->invoices ?? 0),
                'revenue' => $revenue, 'fnb' => (int) ($inv[$u->id]->fnb ?? 0), 'sessions' => (int) ($sessions[$u->id] ?? 0),
                'shifts' => $s->count(), 'hours' => round($hours, 1), 'revenue_per_hour' => $hours > 0 ? (int) round($revenue / $hours) : 0,
                'cash_variance' => (int) $s->sum('variance'),
            ];
        })->filter(fn ($r) => $r['invoices'] || $r['shifts'])->values()->all();
    }

    public function reservationStats(Carbon $from, Carbon $to): array
    {
        $rows = Reservation::whereBetween('starts_at', [$from, $to])->selectRaw('status, COUNT(*) as c')->groupBy('status')->pluck('c', 'status');
        $total = (int) $rows->sum();

        return [
            'total' => $total,
            'by_status' => $rows->map(fn ($c) => (int) $c)->all(),
            'cancellation_rate' => $total ? round(($rows['cancelled'] ?? 0) / $total * 100, 1) : 0,
            'no_show_rate' => $total ? round(($rows['no_show'] ?? 0) / $total * 100, 1) : 0,
        ];
    }

    public function paymentMix(Carbon $from, Carbon $to): array
    {
        return Payment::whereHas('invoice', fn ($q) => $q->paidBetween($from, $to))
            ->groupBy('method')->selectRaw('method, SUM(amount) as total')->pluck('total', 'method')
            ->map(fn ($v, $k) => ['method' => $k, 'label' => config("cuespace.payment_methods.$k"), 'total' => (int) $v])->values()->all();
    }

    /** Daily rows for CSV/PDF reports. */
    public function dailyReport(Carbon $from, Carbon $to): array
    {
        $occ = collect($this->occupancySeries($from, $to))->keyBy('date');
        $sessions = PlaySession::where('status', PlaySession::ENDED)->whereBetween('ended_at', [$from, $to])->get(['ended_at'])
            ->groupBy(fn ($s) => $s->ended_at->toDateString())->map->count();
        $invoices = $this->revenueInvoices($from, $to)->get(['paid_at', 'member_discount', 'promo_discount', 'tax_amount'])
            ->groupBy(fn ($i) => $i->paid_at->toDateString());

        return collect($this->revenueSeries($from, $to))->map(fn ($r) => [
            'date' => $r['date'],
            'sessions' => (int) ($sessions[$r['date']] ?? 0),
            'table' => $r['table'], 'fnb' => $r['fnb'], 'other' => $r['other'],
            'discounts' => (int) ($invoices[$r['date']] ?? collect())->sum(fn ($i) => $i->member_discount + $i->promo_discount),
            'tax' => (int) ($invoices[$r['date']] ?? collect())->sum('tax_amount'),
            'total' => $r['total'],
            'occupancy' => $occ[$r['date']]['occupancy'] ?? 0,
        ])->all();
    }
}
