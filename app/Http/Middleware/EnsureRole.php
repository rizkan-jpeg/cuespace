<?php

namespace App\Http\Middleware;

use App\Enums\Role;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** Server-side role gate: `->middleware('role:admin,owner')`. */
class EnsureRole
{
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $user = $request->user();
        if (! $user || ! $user->is_active) {
            abort(403, 'Your account is not active.');
        }
        $allowed = array_map(fn ($r) => Role::from($r), $roles);
        if (! in_array($user->role, $allowed, true)) {
            abort(403, 'You do not have access to this area.');
        }

        return $next($request);
    }
}
