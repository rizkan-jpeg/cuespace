<?php

namespace App\Http\Controllers\Admin;

use App\Enums\Role;
use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;
use Inertia\Response;

class StaffController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('admin/staff', [
            'staff' => User::whereIn('role', ['cashier', 'admin', 'owner'])->orderByRaw("CASE role WHEN 'owner' THEN 0 WHEN 'admin' THEN 1 ELSE 2 END")->orderBy('name')
                ->withCount(['shifts', 'shifts as open_shifts' => fn ($q) => $q->whereNull('closed_at')])->get()
                ->map(fn ($u) => ['id' => $u->id, 'name' => $u->name, 'email' => $u->email, 'phone' => $u->phone, 'role' => $u->role->value,
                    'is_active' => $u->is_active, 'shifts' => $u->shifts_count, 'on_shift' => $u->open_shifts > 0, 'last_login_at' => $u->last_login_at?->toIso8601String()]),
            'assignable' => $this->assignable(request()->user()),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:80'],
            'email' => ['required', 'email', 'max:120', 'unique:users,email'],
            'phone' => ['nullable', 'string', 'max:32'],
            'role' => ['required', Rule::in($this->assignable($request->user()))],
            'password' => ['required', Password::defaults()],
        ]);
        $user = new User(['name' => $data['name'], 'email' => $data['email'], 'phone' => $data['phone'] ?? null, 'password' => Hash::make($data['password'])]);
        $user->forceFill(['role' => $data['role'], 'email_verified_at' => now(), 'is_active' => true])->save();
        AuditLog::record('staff.created', $user, ['role' => $data['role']]);

        return back()->with('success', "{$user->name} can now sign in as {$data['role']}.");
    }

    public function update(Request $request, User $user): RedirectResponse
    {
        $actor = $request->user();
        abort_unless($user->role->isStaff(), 404);
        // Admins manage cashiers only; owners manage admins and cashiers. Nobody edits their own role or status.
        abort_if($user->id === $actor->id || ! in_array($user->role->value, $this->assignable($actor), true), 403, 'You cannot change this account.');
        $data = $request->validate(['role' => ['required', Rule::in($this->assignable($actor))], 'is_active' => ['required', 'boolean']]);
        if (! $data['is_active'] && $user->openShift()) {
            return back()->with('error', "{$user->name} has an open shift. Close it before deactivating.");
        }
        $user->forceFill($data)->save();
        AuditLog::record('staff.updated', $user, $data);

        return back()->with('success', "{$user->name} updated.");
    }

    /** @return list<string> */
    private function assignable(User $actor): array
    {
        return $actor->role === Role::Owner ? ['cashier', 'admin'] : ['cashier'];
    }
}
