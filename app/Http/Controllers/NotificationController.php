<?php

namespace App\Http\Controllers;

use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class NotificationController extends Controller
{
    public function index(Request $request): Response
    {
        $filter = $request->query('filter', 'all');
        $items = $request->user()->notifications()
            ->when($filter === 'unread', fn ($q) => $q->whereNull('read_at'))
            ->latest()->paginate(20)->withQueryString()
            ->through(fn ($n) => ['id' => $n->id, 'read' => $n->read_at !== null, 'at' => $n->created_at->toIso8601String(), ...$n->data]);

        return Inertia::render('notifications', ['items' => $items, 'filter' => $filter]);
    }

    public function read(Request $request, string $id): RedirectResponse
    {
        $n = $request->user()->notifications()->whereKey($id)->firstOrFail();
        $n->markAsRead();

        return ! empty($n->data['url']) ? redirect($n->data['url']) : back();
    }

    public function readAll(Request $request): RedirectResponse
    {
        $request->user()->unreadNotifications->markAsRead();

        return back()->with('success', 'All notifications marked as read.');
    }
}
