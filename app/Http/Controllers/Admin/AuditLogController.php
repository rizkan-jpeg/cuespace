<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class AuditLogController extends Controller
{
    public function index(Request $request): Response
    {
        $q = AuditLog::with('user:id,name,role')
            ->when($request->query('action'), fn ($q, $a) => $q->where('action', 'like', "{$a}%"))
            ->latest('created_at');

        return Inertia::render('admin/audit', [
            'logs' => $q->paginate(30)->withQueryString()->through(fn ($a) => [
                'id' => $a->id, 'action' => $a->action, 'user' => $a->user?->name, 'role' => $a->user?->role->value,
                'subject' => $a->subject_type ? class_basename($a->subject_type).' #'.$a->subject_id : null,
                'properties' => $a->properties, 'ip' => $a->ip_address, 'at' => $a->created_at->toIso8601String(),
            ]),
            'groups' => AuditLog::selectRaw('action')->distinct()->pluck('action')->map(fn ($a) => explode('.', $a)[0])->unique()->values(),
            'action' => $request->query('action'),
        ]);
    }
}
