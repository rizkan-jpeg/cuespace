<?php

namespace App\Http\Controllers\Owner;

use App\Http\Controllers\Controller;
use App\Services\AnalyticsService;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ReportController extends Controller
{
    public function __construct(private AnalyticsService $analytics) {}

    public function index(Request $request): Response
    {
        [$period, $from, $to] = $this->period($request);

        return Inertia::render('owner/reports', [
            'period' => $period, 'anchor' => $request->query('date', today()->toDateString()),
            'from' => $from->toDateString(), 'to' => $to->toDateString(),
            'rows' => $this->analytics->dailyReport($from, $to),
            'kpis' => $this->analytics->kpis($from, $to),
            'products' => $this->analytics->topProducts($from, $to, 10),
            'payment_mix' => $this->analytics->paymentMix($from, $to),
        ]);
    }

    public function export(Request $request): StreamedResponse|\Illuminate\Http\Response
    {
        $request->validate(['format' => ['required', 'in:csv,pdf']]);
        [$period, $from, $to] = $this->period($request);
        $rows = $this->analytics->dailyReport($from, $to);
        $name = "cuespace-{$period}-report-{$from->toDateString()}".($period === 'daily' ? '' : "-to-{$to->toDateString()}");

        if ($request->query('format') === 'pdf') {
            return Pdf::loadView('pdf.report', [
                'period' => ucfirst($period), 'from' => $from, 'to' => $to, 'rows' => $rows,
                'kpis' => $this->analytics->kpis($from, $to), 'products' => $this->analytics->topProducts($from, $to, 10),
                'payment_mix' => $this->analytics->paymentMix($from, $to), 'generated' => now(), 'by' => $request->user()->name,
            ])->setPaper('a4')->download("{$name}.pdf");
        }

        return response()->streamDownload(function () use ($rows) {
            $out = fopen('php://output', 'w');
            fputcsv($out, ['date', 'sessions', 'table_revenue', 'fnb_revenue', 'other_revenue', 'discounts', 'tax', 'total_revenue', 'occupancy_percent']);
            foreach ($rows as $r) {
                fputcsv($out, [$r['date'], $r['sessions'], $r['table'], $r['fnb'], $r['other'], $r['discounts'], $r['tax'], $r['total'], $r['occupancy']]);
            }
            fclose($out);
        }, "{$name}.csv", ['Content-Type' => 'text/csv; charset=UTF-8']);
    }

    /** @return array{0:string,1:Carbon,2:Carbon} */
    private function period(Request $request): array
    {
        $request->validate(['period' => ['nullable', 'in:daily,weekly,monthly'], 'date' => ['nullable', 'date', 'before_or_equal:today']]);
        $period = $request->query('period', 'weekly');
        $d = Carbon::parse($request->query('date', today()->toDateString()));
        [$from, $to] = match ($period) {
            'daily' => [$d->copy()->startOfDay(), $d->copy()->endOfDay()],
            'monthly' => [$d->copy()->startOfMonth(), $d->copy()->endOfMonth()],
            default => [$d->copy()->startOfWeek(), $d->copy()->endOfWeek()],
        };

        return [$period, $from, $to->min(now()->endOfDay())];
    }
}
