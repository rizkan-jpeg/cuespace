<?php

namespace App\Http\Controllers\Pos;

use App\Http\Controllers\Controller;
use App\Models\Promo;
use App\Models\User;
use App\Services\BillCalculator;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class LookupController extends Controller
{
    public function customers(Request $request): JsonResponse
    {
        $term = trim((string) $request->query('q'));
        if (mb_strlen($term) < 2) {
            return response()->json([]);
        }

        return response()->json(User::with('tier:id,name')->where('role', 'customer')->where('is_active', true)
            ->where(fn ($q) => $q->where('name', 'like', "%{$term}%")->orWhere('email', 'like', "%{$term}%")->orWhere('phone', 'like', "%{$term}%"))
            ->orderBy('name')->limit(8)->get()
            ->map(fn ($u) => ['id' => $u->id, 'name' => $u->name, 'email' => $u->email, 'tier' => $u->tier?->name, 'points' => $u->loyalty_points]));
    }

    /** Validates a promo against an amount split, without applying it. */
    public function promo(Request $request, BillCalculator $bills): JsonResponse
    {
        $data = $request->validate(['code' => ['nullable', 'string', 'max:24'], 'table' => ['required', 'integer', 'min:0'], 'fnb' => ['required', 'integer', 'min:0'], 'customer_id' => ['nullable', 'integer']]);
        $customer = isset($data['customer_id']) ? User::with('tier')->where('role', 'customer')->find($data['customer_id']) : null;
        $promo = ! empty($data['code']) ? Promo::where('code', strtoupper($data['code']))->first() : null;
        $bill = $bills->calculate($data['table'], $data['fnb'], 0, $customer, $promo, 0, strictPromo: false);
        if (! empty($data['code']) && ! $promo) {
            return response()->json(['ok' => false, 'message' => 'Promo code not found.', 'bill' => $bill]);
        }

        return response()->json(['ok' => $promo ? $bill['promo_error'] === null : true, 'message' => $promo ? ($bill['promo_error'] ?? $promo->name) : '', 'bill' => $bill]);
    }
}
