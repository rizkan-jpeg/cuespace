<?php

namespace App\Services;

use App\Exceptions\BusinessRuleException;
use App\Models\AuditLog;
use App\Models\Invoice;
use App\Models\Order;
use App\Models\PlaySession;
use App\Models\Promo;
use App\Models\Reservation;
use App\Models\User;
use App\Notifications\CueNotification;
use Illuminate\Support\Facades\DB;

class CheckoutService
{
    public function __construct(
        private BillCalculator $bills,
        private PaymentRecorder $payments,
        private LoyaltyService $loyalty,
        private SessionService $sessions,
        private ShiftService $shifts,
    ) {}

    /** Live bill for a session (ended or still running). */
    public function preview(PlaySession $session, ?Promo $promo = null): array
    {
        $price = $session->ended_at
            ? ['minutes' => $session->billed_minutes, 'amount' => $session->table_amount, 'segments' => []]
            : $this->sessions->price($session);
        $fnb = (int) $session->orders()->where('status', Order::OPEN)->sum('subtotal');
        $prepaid = $session->reservation?->prepaid_amount ?? 0;

        return [
            'pricing' => $price,
            'bill' => $this->bills->calculate($price['amount'], $fnb, 0, $session->customer, $promo, $prepaid, strictPromo: false),
        ];
    }

    /** @param  array<int, array{method:string, amount:int, tendered?:int, payer_label?:string}>  $payments */
    public function checkoutSession(PlaySession $session, User $cashier, ?Promo $promo, array $payments): Invoice
    {
        $shift = $this->shifts->requireOpen($cashier);

        return DB::transaction(function () use ($session, $cashier, $promo, $payments, $shift) {
            $s = PlaySession::whereKey($session->id)->lockForUpdate()->firstOrFail();
            if ($s->isActive()) {
                $s = $this->sessions->end($s);
            }
            if ($s->invoice()->exists()) {
                throw new BusinessRuleException('This session has already been paid.', 'payments');
            }

            $orders = $s->orders()->where('status', Order::OPEN)->with('items')->get();
            $fnb = (int) $orders->sum('subtotal');
            $promo = $promo ? Promo::whereKey($promo->id)->lockForUpdate()->first() : null;
            $bill = $this->bills->calculate($s->table_amount, $fnb, 0, $s->customer, $promo, $s->reservation?->prepaid_amount ?? 0);
            $rows = $this->payments->validate($bill['total'], $payments);

            $lines = [['label' => "Table {$s->table->code} ({$s->table->type}) · {$s->billed_minutes} min", 'amount' => $s->table_amount]];
            foreach ($orders->flatMap->items as $item) {
                $lines[] = ['label' => "{$item->quantity} × {$item->product_name}", 'amount' => $item->line_total];
            }

            $invoice = $this->createInvoice('session', $bill, $lines, $cashier, $shift->id, $s->customer, $s->guest_name, $promo, [
                'play_session_id' => $s->id, 'reservation_id' => $s->reservation_id,
            ]);
            $this->payments->record($invoice, $rows);

            $orders->each->update(['status' => Order::BILLED]);
            if ($s->reservation) {
                $s->reservation->update(['status' => Reservation::COMPLETED]);
            }
            $this->afterPayment($invoice, $promo);

            return $invoice;
        });
    }

    /** F&B sold at the counter without a table. */
    public function checkoutCounter(Order $order, User $cashier, ?User $customer, ?Promo $promo, array $payments): Invoice
    {
        $shift = $this->shifts->requireOpen($cashier);

        return DB::transaction(function () use ($order, $cashier, $customer, $promo, $payments, $shift) {
            $o = Order::whereKey($order->id)->lockForUpdate()->with('items')->firstOrFail();
            if ($o->status !== Order::OPEN || $o->items->isEmpty()) {
                throw new BusinessRuleException('Nothing to charge on this order.', 'payments');
            }
            $promo = $promo ? Promo::whereKey($promo->id)->lockForUpdate()->first() : null;
            $bill = $this->bills->calculate(0, $o->subtotal, 0, $customer, $promo);
            $rows = $this->payments->validate($bill['total'], $payments);
            $lines = $o->items->map(fn ($i) => ['label' => "{$i->quantity} × {$i->product_name}", 'amount' => $i->line_total])->all();

            $invoice = $this->createInvoice('counter', $bill, $lines, $cashier, $shift->id, $customer, null, $promo, []);
            $this->payments->record($invoice, $rows);
            $o->update(['status' => Order::BILLED, 'customer_id' => $customer?->id]);
            $this->afterPayment($invoice, $promo);

            return $invoice;
        });
    }

    public function void(Invoice $invoice, User $actor, string $reason): void
    {
        DB::transaction(function () use ($invoice, $actor, $reason) {
            $i = Invoice::whereKey($invoice->id)->lockForUpdate()->firstOrFail();
            if ($i->status !== 'paid') {
                throw new BusinessRuleException('Only paid invoices can be voided.', 'reason');
            }
            $i->update(['status' => 'void', 'voided_at' => now(), 'void_reason' => $reason]);
            if ($i->customer) {
                $this->loyalty->reverse($i->customer, $i);
            }
            if ($i->promo_id) {
                Promo::whereKey($i->promo_id)->where('used_count', '>', 0)->decrement('used_count');
            }
            AuditLog::record('invoice.voided', $i, ['reason' => $reason, 'by' => $actor->id]);
        });
    }

    private function createInvoice(string $type, array $bill, array $lines, User $cashier, int $shiftId, ?User $customer, ?string $guest, ?Promo $promo, array $extra): Invoice
    {
        if ($bill['promo_discount'] > 0) {
            $lines[] = ['label' => "Promo {$promo->code}", 'amount' => -$bill['promo_discount']];
        }
        if ($bill['member_discount'] > 0) {
            $lines[] = ['label' => "Member discount ({$customer->tier->name})", 'amount' => -$bill['member_discount']];
        }

        return Invoice::create($extra + [
            'number' => Code::invoiceNumber(now()), 'type' => $type, 'customer_id' => $customer?->id,
            'cashier_id' => $cashier->id, 'shift_id' => $shiftId, 'promo_id' => $bill['promo_discount'] > 0 ? $promo?->id : null,
            'customer_name' => $customer?->name ?? $guest ?? 'Walk-in guest',
            'table_amount' => $bill['table_amount'], 'fnb_amount' => $bill['fnb_amount'], 'other_amount' => $bill['other_amount'],
            'subtotal' => $bill['subtotal'], 'member_discount' => $bill['member_discount'], 'promo_discount' => $bill['promo_discount'],
            'prepaid_credit' => $bill['prepaid_credit'], 'tax_amount' => $bill['tax_amount'], 'total' => $bill['total'],
            'status' => 'paid', 'paid_at' => now(), 'lines' => $lines,
        ]);
    }

    private function afterPayment(Invoice $invoice, ?Promo $promo): void
    {
        if ($invoice->promo_id && $promo) {
            $promo->increment('used_count');
        }
        if ($invoice->customer) {
            // Points on everything the customer paid for this visit, including the prepayment.
            $earned = $this->loyalty->earn($invoice->customer, $invoice, $invoice->total + $invoice->prepaid_credit);
            $invoice->update(['points_earned' => $earned]);
            $invoice->customer->notify(new CueNotification('payment', 'Receipt '.$invoice->number, 'Paid Rp'.number_format($invoice->total, 0, ',', '.').($earned ? " · +{$earned} points" : '').'.', "/invoices/{$invoice->number}"));
        }
        AuditLog::record('invoice.paid', $invoice, ['total' => $invoice->total]);
    }
}
