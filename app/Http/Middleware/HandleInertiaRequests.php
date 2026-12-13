<?php

namespace App\Http\Middleware;

use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    protected $rootView = 'app';

    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    public function share(Request $request): array
    {
        $user = $request->user();

        return [
            ...parent::share($request),
            'name' => config('app.name'),
            'auth' => [
                'user' => $user ? [
                    'id' => $user->id, 'name' => $user->name, 'email' => $user->email, 'role' => $user->role->value,
                    'tier' => $user->tier?->only(['name', 'slug', 'color']), 'points' => $user->loyalty_points,
                    'email_verified_at' => $user->email_verified_at,
                ] : null,
            ],
            'flash' => [
                'success' => fn () => $request->session()->get('success'),
                'error' => fn () => $request->session()->get('error'),
            ],
            'notifications' => fn () => $user ? [
                'unread' => $user->unreadNotifications()->count(),
                'latest' => $user->notifications()->latest()->limit(8)->get()->map(fn ($n) => [
                    'id' => $n->id, 'read' => $n->read_at !== null, 'at' => $n->created_at->toIso8601String(), ...$n->data,
                ]),
            ] : null,
            'shift' => fn () => $user && in_array($user->role->value, ['cashier', 'admin'], true)
                ? $user->openShift()?->only(['id', 'opened_at']) : null,
        ];
    }
}
