<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\MembershipTier;
use App\Models\User;
use App\Notifications\CueNotification;
use Illuminate\Auth\Events\Registered;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rules;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class RegisteredUserController extends Controller
{
    /**
     * Show the registration page.
     */
    public function create(): Response
    {
        return Inertia::render('auth/register');
    }

    /**
     * Handle an incoming registration request.
     *
     * @throws ValidationException
     */
    public function store(Request $request): RedirectResponse
    {
        $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'required|string|lowercase|email|max:255|unique:'.User::class,
            'password' => ['required', 'confirmed', Rules\Password::defaults()],
            'phone' => ['nullable', 'string', 'max:32', 'regex:/^[0-9 +\-()]+$/'],
        ]);

        $user = User::create([
            'name' => $request->name,
            'email' => $request->email,
            'password' => Hash::make($request->password),
            'phone' => $request->phone,
        ]);
        // Self-registration always creates a customer on the entry tier; staff accounts are created by admins.
        $user->forceFill(['role' => 'customer', 'membership_tier_id' => MembershipTier::orderBy('min_points')->value('id')])->save();
        $user->notify(new CueNotification('system', 'Welcome to CueSpace', 'Book a table, collect points and join tournaments. Try code NEWMEMBER on your first visit.', '/book'));

        event(new Registered($user));

        Auth::login($user);

        return to_route('dashboard');
    }
}
