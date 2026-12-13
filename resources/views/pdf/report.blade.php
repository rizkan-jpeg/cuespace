@php($rp = fn ($v) => 'Rp'.number_format((int) $v, 0, ',', '.'))
<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>CueSpace {{ $period }} report</title>
<style>
    @page { margin: 32px 36px; }
    body { font-family: DejaVu Sans, sans-serif; font-size: 9.5px; color: #1b1b18; }
    h1 { font-family: DejaVu Serif, serif; font-size: 22px; margin: 0; color: #0f2a1f; }
    h2 { font-family: DejaVu Serif, serif; font-size: 12px; margin: 18px 0 6px; color: #0f2a1f; border-bottom: 1px solid #b08d57; padding-bottom: 3px; }
    .muted { color: #6b6b63; } .r { text-align: right; }
    table { width: 100%; border-collapse: collapse; }
    th { text-align: left; font-size: 8px; text-transform: uppercase; letter-spacing: .6px; color: #6b6b63; border-bottom: 1px solid #ccc; padding: 4px 3px; }
    td { padding: 4px 3px; border-bottom: 1px solid #eee; }
    .kpi td { border: 0; padding: 6px 8px; background: #f4efe4; width: 25%; }
    .kpi b { display: block; font-size: 13px; color: #0f2a1f; }
    tfoot td { font-weight: bold; border-top: 1px solid #999; }
    .band { height: 4px; background: #0f2a1f; margin-bottom: 14px; }
</style></head>
<body>
<div class="band"></div>
<h1>CueSpace · {{ $period }} report</h1>
<div class="muted">{{ $from->format('D d M Y') }} – {{ $to->format('D d M Y') }} · generated {{ $generated->format('d M Y H:i') }} by {{ $by }}</div>

<h2>Summary</h2>
<table class="kpi"><tr>
    <td>Revenue<b>{{ $rp($kpis['revenue']) }}</b></td>
    <td>Table revenue<b>{{ $rp($kpis['table_revenue']) }}</b></td>
    <td>F&amp;B revenue<b>{{ $rp($kpis['fnb_revenue']) }}</b></td>
    <td>Occupancy<b>{{ $kpis['occupancy'] }}%</b></td>
</tr><tr>
    <td>Sessions<b>{{ number_format($kpis['sessions']) }}</b></td>
    <td>Avg. session<b>{{ $kpis['avg_session_minutes'] }} min</b></td>
    <td>Avg. ticket<b>{{ $rp($kpis['avg_ticket']) }}</b></td>
    <td>New members<b>{{ $kpis['new_members'] }}</b></td>
</tr></table>

<h2>Daily breakdown</h2>
<table>
    <thead><tr><th>Date</th><th class="r">Sessions</th><th class="r">Table</th><th class="r">F&amp;B</th><th class="r">Other</th><th class="r">Discounts</th><th class="r">Tax</th><th class="r">Revenue</th><th class="r">Occ.</th></tr></thead>
    <tbody>
    @foreach($rows as $r)
        <tr><td>{{ \Illuminate\Support\Carbon::parse($r['date'])->format('D d M') }}</td><td class="r">{{ $r['sessions'] }}</td><td class="r">{{ $rp($r['table']) }}</td><td class="r">{{ $rp($r['fnb']) }}</td><td class="r">{{ $rp($r['other']) }}</td><td class="r">{{ $rp($r['discounts']) }}</td><td class="r">{{ $rp($r['tax']) }}</td><td class="r">{{ $rp($r['total']) }}</td><td class="r">{{ $r['occupancy'] }}%</td></tr>
    @endforeach
    </tbody>
    <tfoot><tr><td>Total</td>
        <td class="r">{{ collect($rows)->sum('sessions') }}</td>
        @foreach(['table','fnb','other','discounts','tax','total'] as $k)<td class="r">{{ $rp(collect($rows)->sum($k)) }}</td>@endforeach
        <td></td></tr></tfoot>
</table>

<h2>Top products</h2>
<table>
    <thead><tr><th>Product</th><th class="r">Qty</th><th class="r">Revenue</th><th class="r">Margin</th></tr></thead>
    <tbody>@forelse($products as $p)<tr><td>{{ $p['name'] }}</td><td class="r">{{ $p['quantity'] }}</td><td class="r">{{ $rp($p['revenue']) }}</td><td class="r">{{ $rp($p['margin']) }}</td></tr>@empty<tr><td colspan="4" class="muted">No product sales in this period.</td></tr>@endforelse</tbody>
</table>

<h2>Payment mix</h2>
<table><tbody>@forelse($payment_mix as $m)<tr><td>{{ $m['label'] }}</td><td class="r">{{ $rp($m['total']) }}</td></tr>@empty<tr><td class="muted">No payments.</td></tr>@endforelse</tbody></table>

<p class="muted" style="margin-top:18px">CueSpace is a portfolio demonstration with synthetic data and simulated payments. Revenue recognises booking deposits at check-out or no-show; refunds and voids are excluded.</p>
</body></html>
