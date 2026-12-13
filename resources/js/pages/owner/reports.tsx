import { router } from '@inertiajs/react';
import { Download, FileSpreadsheet, FileText } from 'lucide-react';
import { Money, PageHeader, Panel, Stat } from '@/components/cue/ui';
import StaffLayout from '@/layouts/staff-layout';
import { dateShort, minutes, pct, rupiah, todayInVenue } from '@/lib/format';
import { cn } from '@/lib/utils';

interface Row { date: string; sessions: number; table: number; fnb: number; other: number; discounts: number; tax: number; total: number; occupancy: number }
interface Props {
    period: 'daily' | 'weekly' | 'monthly';
    anchor: string;
    from: string;
    to: string;
    rows: Row[];
    kpis: { revenue: number; table_revenue: number; fnb_revenue: number; sessions: number; avg_session_minutes: number; occupancy: number; avg_ticket: number; new_members: number };
    products: { name: string; quantity: number; revenue: number; margin: number }[];
    payment_mix: { method: string; label: string; total: number }[];
}

export default function Reports({ period, anchor, from, to, rows, kpis, products, payment_mix }: Props) {
    const go = (q: Record<string, string>) => router.get('/owner/reports', { period, date: anchor, ...q }, { preserveScroll: true });
    const exportUrl = (format: string) => route('owner.reports.export', { period, date: anchor, format });
    const sum = (k: keyof Row) => rows.reduce((s, r) => s + (r[k] as number), 0);

    return (
        <StaffLayout title="Reports" wide>
            <PageHeader eyebrow="Owner" title="Reports" description={`${dateShort(from)}${from !== to ? ` – ${dateShort(to)}` : ''}. Same numbers as the dashboard, laid out for the books.`}
                actions={<>
                    <a href={exportUrl('csv')} className="btn btn-outline"><FileSpreadsheet className="size-4" /> CSV</a>
                    <a href={exportUrl('pdf')} className="btn btn-primary"><FileText className="size-4" /> PDF</a>
                </>} />
            <div className="mb-6 flex flex-wrap items-center gap-2">
                <div className="flex rounded-md border border-line bg-white p-0.5 text-[13px]">
                    {(['daily', 'weekly', 'monthly'] as const).map((p) => (
                        <button key={p} type="button" onClick={() => go({ period: p })} className={cn('rounded px-3 py-1.5 font-semibold capitalize', period === p ? 'bg-felt text-cream' : 'text-stone hover:text-ink')}>{p}</button>
                    ))}
                </div>
                <label className="flex items-center gap-2 text-[13px] text-stone">
                    {period === 'daily' ? 'Day' : period === 'weekly' ? 'Week containing' : 'Month containing'}
                    <input className="input h-9 w-auto text-[13px]" type="date" max={todayInVenue()} value={anchor} onChange={(e) => e.target.value && go({ date: e.target.value })} />
                </label>
            </div>
            <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
                <Stat tone="dark" label="Revenue" value={rupiah(kpis.revenue)} />
                <Stat label="Sessions" value={kpis.sessions.toLocaleString('id-ID')} hint={`avg ${minutes(kpis.avg_session_minutes)}`} />
                <Stat label="Occupancy" value={pct(kpis.occupancy)} />
                <Stat label="Avg. ticket" value={rupiah(kpis.avg_ticket)} hint={`${kpis.new_members} new members`} />
            </div>
            <Panel title="Daily breakdown" className="mb-6" padded={false} action={<a href={exportUrl('csv')} className="inline-flex items-center gap-1 text-[13px] font-semibold text-felt hover:underline"><Download className="size-3.5" /> Download</a>}>
                <div className="overflow-x-auto">
                    <table className="table-clean">
                        <thead><tr><th>Date</th><th className="text-right">Sessions</th><th className="text-right">Tables</th><th className="text-right">F&B</th><th className="text-right">Other</th><th className="text-right">Discounts</th><th className="text-right">Tax</th><th className="text-right">Revenue</th><th className="text-right">Occupancy</th></tr></thead>
                        <tbody>
                            {rows.map((r) => (
                                <tr key={r.date}>
                                    <td className="whitespace-nowrap">{dateShort(r.date)}</td>
                                    <td className="tabular text-right font-mono">{r.sessions}</td>
                                    <td className="text-right"><Money value={r.table} /></td>
                                    <td className="text-right"><Money value={r.fnb} /></td>
                                    <td className="text-right"><Money value={r.other} /></td>
                                    <td className="text-right text-stone"><Money value={r.discounts} /></td>
                                    <td className="text-right text-stone"><Money value={r.tax} /></td>
                                    <td className="text-right font-semibold"><Money value={r.total} /></td>
                                    <td className="tabular text-right font-mono">{pct(r.occupancy)}</td>
                                </tr>
                            ))}
                            <tr className="bg-cream/60 font-semibold">
                                <td>Total</td><td className="tabular text-right font-mono">{sum('sessions')}</td>
                                {(['table', 'fnb', 'other', 'discounts', 'tax', 'total'] as const).map((k) => <td key={k} className="text-right"><Money value={sum(k)} /></td>)}
                                <td />
                            </tr>
                        </tbody>
                    </table>
                </div>
            </Panel>
            <div className="grid gap-6 lg:grid-cols-2">
                <Panel title="Top products" padded={false}>
                    {products.length === 0 ? <p className="px-5 py-6 text-[14px] text-stone">No product sales.</p> : (
                        <table className="table-clean">
                            <thead><tr><th>Product</th><th className="text-right">Qty</th><th className="text-right">Revenue</th><th className="text-right">Margin</th></tr></thead>
                            <tbody>{products.map((p) => <tr key={p.name}><td>{p.name}</td><td className="tabular text-right font-mono">{p.quantity}</td><td className="text-right"><Money value={p.revenue} /></td><td className="text-right text-ok"><Money value={p.margin} /></td></tr>)}</tbody>
                        </table>
                    )}
                </Panel>
                <Panel title="Payment mix" padded={false}>
                    <table className="table-clean"><tbody>
                        {payment_mix.length === 0 && <tr><td className="text-stone">No payments.</td></tr>}
                        {payment_mix.map((m) => <tr key={m.method}><td>{m.label}</td><td className="text-right"><Money value={m.total} /></td></tr>)}
                    </tbody></table>
                </Panel>
            </div>
        </StaffLayout>
    );
}
