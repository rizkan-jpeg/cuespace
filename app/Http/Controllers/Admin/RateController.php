<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\RateRule;
use App\Services\PricingService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class RateController extends Controller
{
    public function index(PricingService $pricing): Response
    {
        // Preview: price of one hour starting at each opening hour, this week, per type.
        $week = [];
        foreach (['regular', 'vip'] as $type) {
            for ($d = 1; $d <= 7; $d++) {
                for ($h = config('cuespace.open_hour'); $h < config('cuespace.close_hour'); $h++) {
                    $at = Carbon::now()->startOfWeek()->addDays($d - 1)->setTime($h, 0);
                    $week[$type][] = ['day' => $d, 'hour' => $h, 'rate' => $pricing->currentRate($type, $at)->hourly_rate];
                }
            }
        }

        return Inertia::render('admin/rates', [
            'rules' => RateRule::orderBy('table_type')->orderByDesc('priority')->get(),
            'grid' => $week,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $rule = RateRule::create($this->validated($request));
        AuditLog::record('rate.created', $rule);

        return back()->with('success', 'Rate rule added.');
    }

    public function update(Request $request, RateRule $rate): RedirectResponse
    {
        $rate->update($this->validated($request));
        AuditLog::record('rate.updated', $rate, ['changes' => $rate->getChanges()]);

        return back()->with('success', 'Rate rule saved.');
    }

    public function destroy(RateRule $rate): RedirectResponse
    {
        if ($rate->priority === 0 && RateRule::where('table_type', $rate->table_type)->where('priority', 0)->count() === 1) {
            return back()->with('error', 'Each table type needs one base rate. Edit it instead of deleting.');
        }
        AuditLog::record('rate.deleted', $rate, $rate->only(['label', 'hourly_rate']));
        $rate->delete();

        return back()->with('success', 'Rate rule removed.');
    }

    private function validated(Request $request): array
    {
        return $request->validate([
            'table_type' => ['required', Rule::in(['regular', 'vip'])],
            'label' => ['required', 'string', 'max:60'],
            'hourly_rate' => ['required', 'integer', 'min:1000', 'max:10000000'],
            'days' => ['required', 'array', 'min:1'], 'days.*' => ['integer', 'between:1,7'],
            'starts_at' => ['required', 'date_format:H:i'], 'ends_at' => ['required', 'date_format:H:i'],
            'priority' => ['required', 'integer', 'min:0', 'max:100'],
            'is_happy_hour' => ['boolean'], 'is_active' => ['boolean'],
        ]);
    }
}
