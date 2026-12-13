<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\PoolTable;
use App\Models\Reservation;
use App\Support\Present;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class TableController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('admin/tables', [
            'tables' => PoolTable::orderBy('code')->withCount(['reservations as upcoming' => fn ($q) => $q->whereIn('status', [Reservation::CONFIRMED, Reservation::PENDING])->where('starts_at', '>', now())])
                ->get()->map(fn ($t) => Present::table($t) + ['upcoming' => $t->upcoming]),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $t = PoolTable::create($this->validated($request) + ['pos_x' => 40, 'pos_y' => 40]);
        AuditLog::record('table.created', $t);

        return back()->with('success', "Table {$t->code} added. Drag it into place on the floor plan.");
    }

    public function update(Request $request, PoolTable $table): RedirectResponse
    {
        $data = $this->validated($request, $table);
        if ($data['status'] === 'maintenance' && $table->status === 'occupied') {
            return back()->with('error', 'End the running session before putting this table into maintenance.');
        }
        $table->update($data);
        AuditLog::record('table.updated', $table, ['changes' => $table->getChanges()]);

        return back()->with('success', "Table {$table->code} saved.");
    }

    public function layout(Request $request): RedirectResponse
    {
        $data = $request->validate(['positions' => ['required', 'array'], 'positions.*.id' => ['required', 'integer', 'exists:pool_tables,id'],
            'positions.*.x' => ['required', 'integer', 'min:0', 'max:1000'], 'positions.*.y' => ['required', 'integer', 'min:0', 'max:640'],
            'positions.*.rotation' => ['required', Rule::in([0, 90])]]);
        foreach ($data['positions'] as $p) {
            PoolTable::whereKey($p['id'])->update(['pos_x' => $p['x'], 'pos_y' => $p['y'], 'rotation' => $p['rotation']]);
        }
        AuditLog::record('table.layout_saved', null, ['count' => count($data['positions'])]);

        return back()->with('success', 'Floor plan saved.');
    }

    private function validated(Request $request, ?PoolTable $table = null): array
    {
        return $request->validate([
            'code' => ['required', 'string', 'max:8', 'alpha_num', Rule::unique('pool_tables')->ignore($table)],
            'name' => ['required', 'string', 'max:60'],
            'type' => ['required', Rule::in(PoolTable::TYPES)],
            'zone' => ['required', 'string', 'max:32'],
            'capacity' => ['required', 'integer', 'min:2', 'max:12'],
            'status' => [Rule::requiredIf((bool) $table), Rule::in(['available', 'maintenance', ...($table?->status === 'occupied' ? ['occupied'] : [])])],
            'is_active' => ['boolean'],
            'notes' => ['nullable', 'string', 'max:200'],
        ]) + ['status' => 'available'];
    }
}
