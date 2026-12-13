@php($rp = fn ($v) => 'Rp'.number_format((int) $v, 0, ',', '.'))
<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>{{ $invoice['number'] }}</title>
<style>
    @page { margin: 14px 12px; }
    body { font-family: DejaVu Sans Mono, monospace; font-size: 9px; color: #111; }
    .c { text-align: center; } .r { text-align: right; }
    h1 { font-family: DejaVu Serif, serif; font-size: 15px; margin: 0; letter-spacing: 2px; }
    .muted { color: #555; } hr { border: 0; border-top: 1px dashed #777; margin: 6px 0; }
    table { width: 100%; border-collapse: collapse; } td { padding: 1px 0; vertical-align: top; }
    .total td { font-size: 11px; font-weight: bold; padding-top: 3px; }
    .stamp { border: 1px solid #111; padding: 2px 4px; font-weight: bold; display: inline-block; margin-top: 4px; }
</style></head>
<body>
<div class="c">
    <h1>CUESPACE</h1>
    <div class="muted">Billiard &amp; Social Club · demo venue</div>
    <div class="muted">Jl. Contoh Raya No. 1, Jakarta (fictional)</div>
</div>
<hr>
<table>
    <tr><td>Invoice</td><td class="r">{{ $invoice['number'] }}</td></tr>
    <tr><td>Date</td><td class="r">{{ $invoice['paid_at'] ? \Illuminate\Support\Carbon::parse($invoice['paid_at'])->timezone(config('app.timezone'))->format('d M Y H:i') : '-' }}</td></tr>
    <tr><td>Customer</td><td class="r">{{ $invoice['customer_name'] ?? 'Walk-in' }}</td></tr>
    @if($invoice['cashier'])<tr><td>Cashier</td><td class="r">{{ $invoice['cashier'] }}</td></tr>@endif
    @if($invoice['session'])<tr><td>Table</td><td class="r">{{ $invoice['session']['table'] }} · {{ $invoice['session']['minutes'] }} min</td></tr>@endif
</table>
<hr>
<table>
@foreach(collect($invoice['lines'])->where('amount', '>=', 0) as $line)
    <tr><td>{{ $line['label'] }}</td><td class="r">{{ $rp($line['amount']) }}</td></tr>
@endforeach
</table>
<hr>
<table>
    <tr><td>Subtotal</td><td class="r">{{ $rp($invoice['subtotal']) }}</td></tr>
    @if($invoice['member_discount'])<tr><td>Member discount</td><td class="r">-{{ $rp($invoice['member_discount']) }}</td></tr>@endif
    @if($invoice['promo_discount'])<tr><td>Promo {{ $invoice['promo'] }}</td><td class="r">-{{ $rp($invoice['promo_discount']) }}</td></tr>@endif
    @if($invoice['tax_amount'])<tr><td>PB1 {{ config('cuespace.tax_percent') }}% (simulated)</td><td class="r">{{ $rp($invoice['tax_amount']) }}</td></tr>@endif
    @if($invoice['prepaid_credit'])<tr><td>Booking deposit</td><td class="r">-{{ $rp($invoice['prepaid_credit']) }}</td></tr>@endif
    <tr class="total"><td>TOTAL</td><td class="r">{{ $rp($invoice['total']) }}</td></tr>
</table>
<hr>
<table>
@foreach($invoice['payments'] as $p)
    <tr><td>{{ $p['label'] }}@if($p['payer_label']) · {{ $p['payer_label'] }}@endif</td><td class="r">{{ $rp($p['amount']) }}</td></tr>
    @if($p['tendered'])<tr class="muted"><td>&nbsp; tendered / change</td><td class="r">{{ $rp($p['tendered']) }} / {{ $rp($p['change_due']) }}</td></tr>@endif
@endforeach
</table>
@if($invoice['points_earned'])<div class="c" style="margin-top:4px">+{{ $invoice['points_earned'] }} loyalty points</div>@endif
@if($invoice['status'] !== 'paid')<div class="c"><span class="stamp">{{ strtoupper($invoice['status']) }}</span></div>@endif
<hr>
<div class="c muted">Simulated payment · portfolio demo, not a tax invoice.<br>Thank you for playing.</div>
</body></html>
