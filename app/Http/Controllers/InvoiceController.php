<?php

namespace App\Http\Controllers;

use App\Models\Invoice;
use App\Support\Present;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class InvoiceController extends Controller
{
    public function show(Request $request, Invoice $invoice): Response
    {
        $this->authorizeView($request, $invoice);

        return Inertia::render('invoices/show', [
            'invoice' => Present::invoice($invoice->load(['payments', 'cashier', 'promo', 'session.table', 'reservation'])),
            'back' => $request->user()->role->value === 'customer' ? route('customer.invoices') : url()->previous(),
        ]);
    }

    public function pdf(Request $request, Invoice $invoice)
    {
        $this->authorizeView($request, $invoice);
        $data = Present::invoice($invoice->load(['payments', 'cashier', 'promo', 'session.table', 'reservation']));

        return Pdf::loadView('pdf.invoice', ['invoice' => $data])->setPaper([0, 0, 226.77, 700])->download("{$invoice->number}.pdf");
    }

    private function authorizeView(Request $request, Invoice $invoice): void
    {
        $user = $request->user();
        abort_unless($user->role->isStaff() || $invoice->customer_id === $user->id, 404);
    }
}
