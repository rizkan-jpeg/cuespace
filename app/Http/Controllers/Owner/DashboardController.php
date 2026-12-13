<?php

namespace App\Http\Controllers\Owner;

use App\Http\Controllers\Controller;
use App\Models\PlaySession;
use App\Models\PoolTable;
use App\Services\AnalyticsService;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function __construct(private AnalyticsService $analytics) {}

    public function index(Request $request): Response
    {
        [$preset, $from, $to, $pf, $pt] = $this->range($request);

        return Inertia::render('owner/dashboard', [
            'range' => ['preset' => $preset, 'from' => $from->toDateString(), 'to' => $to->toDateString(), 'previous_from' => $pf->toDateString(), 'previous_to' => $pt->toDateString()],
            'data' => $this->analytics->overview($from, $to, $pf, $pt),
            'live' => ['tables' => PoolTable::where('is_active', true)->count(), 'occupied' => PlaySession::whereIn('status', ['running', 'paused'])->count()],
        ]);
    }

    public function staff(Request $request): Response
    {
        [$preset, $from, $to] = $this->range($request);

        return Inertia::render('owner/staff', [
            'range' => ['preset' => $preset, 'from' => $from->toDateString(), 'to' => $to->toDateString()],
            'staff' => $this->analytics->staffPerformance($from, $to),
        ]);
    }

    /** @return array{0:string,1:Carbon,2:Carbon,3:Carbon,4:Carbon} */
    private function range(Request $request): array
    {
        $request->validate(['preset' => ['nullable', 'in:7d,30d,90d,mtd,custom'], 'from' => ['nullable', 'date'], 'to' => ['nullable', 'date']]);
        $preset = $request->query('preset', '30d');
        $custom = $preset === 'custom' && $request->query('from') && $request->query('to');

        return [$custom ? 'custom' : $preset, ...$this->analytics->range($custom ? $request->query('from') : null, $custom ? $request->query('to') : null, $preset)];
    }
}
