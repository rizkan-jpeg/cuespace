import { useForm } from '@inertiajs/react';
import { LoaderCircle, LockKeyhole, Unlock } from 'lucide-react';
import { Money, PageHeader, Panel, Stat } from '@/components/cue/ui';
import StaffLayout from '@/layouts/staff-layout';
import { dateTime, rupiah, time } from '@/lib/format';
import { cn } from '@/lib/utils';

interface Summary { invoices: number; revenue: number; by_method: Record<string, { total: number; count: number }>; expected_cash: number }
interface Props {
    open: { id: number; opening_cash: number; opened_at: string; summary: Summary } | null;
    history: { id: number; opening_cash: number; expected_cash: number; counted_cash: number; variance: number; notes: string | null; opened_at: string; closed_at: string; revenue: number }[];
    methods: Record<string, string>;
}

export default function Shift({ open, history, methods }: Props) {
    const opening = useForm({ opening_cash: 500000 });
    const closing = useForm({ counted_cash: open?.summary.expected_cash ?? 0, notes: '' });
    const variance = open ? closing.data.counted_cash - open.summary.expected_cash : 0;

    return (
        <StaffLayout title="My shift">
            <PageHeader eyebrow="Point of sale" title="My shift" description="Every payment is tied to the cashier's open shift. Close with a cash count to reconcile the drawer." />
            {!open ? (
                <Panel title="Open a shift" className="max-w-lg">
                    <label className="block"><span className="field-label">Opening float (cash in drawer)</span>
                        <input className="input tabular font-mono" type="number" min={0} step={1000} value={opening.data.opening_cash} onChange={(e) => opening.setData('opening_cash', Number(e.target.value))} />
                    </label>
                    {Object.values(opening.errors)[0] && <p className="mt-2 text-[13px] text-danger">{Object.values(opening.errors)[0]}</p>}
                    <button type="button" className="btn btn-primary btn-lg mt-4 w-full" disabled={opening.processing} onClick={() => opening.post(route('pos.shift.open'))}>
                        {opening.processing ? <LoaderCircle className="size-4 animate-spin" /> : <Unlock className="size-4" />} Open shift
                    </button>
                </Panel>
            ) : (
                <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
                    <div className="space-y-6">
                        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                            <Stat label="Opened" value={time(open.opened_at)} hint={dateTime(open.opened_at)} />
                            <Stat label="Invoices" value={open.summary.invoices} />
                            <Stat label="Takings" value={rupiah(open.summary.revenue)} />
                            <Stat label="Expected cash" value={rupiah(open.summary.expected_cash)} hint={`float ${rupiah(open.opening_cash)}`} />
                        </div>
                        <Panel title="By payment method" padded={false}>
                            <table className="table-clean">
                                <thead><tr><th>Method</th><th className="text-right">Payments</th><th className="text-right">Total</th></tr></thead>
                                <tbody>
                                    {Object.entries(methods).map(([k, v]) => (
                                        <tr key={k}><td>{v}</td><td className="tabular text-right font-mono">{open.summary.by_method[k]?.count ?? 0}</td><td className="text-right"><Money value={open.summary.by_method[k]?.total ?? 0} /></td></tr>
                                    ))}
                                </tbody>
                            </table>
                        </Panel>
                    </div>
                    <Panel title="Close shift">
                        <label className="block"><span className="field-label">Counted cash in drawer</span>
                            <input className="input tabular font-mono" type="number" min={0} step={500} value={closing.data.counted_cash} onChange={(e) => closing.setData('counted_cash', Number(e.target.value))} />
                        </label>
                        <p className={cn('mt-2 text-[13.5px]', variance === 0 ? 'text-ok' : 'text-danger')}>Variance: <span className="tabular font-mono font-semibold">{variance > 0 ? '+' : ''}{rupiah(variance)}</span></p>
                        <label className="mt-3 block"><span className="field-label">Notes</span>
                            <textarea className="input" rows={3} maxLength={200} value={closing.data.notes} onChange={(e) => closing.setData('notes', e.target.value)} placeholder={variance ? 'Explain the difference' : 'Optional'} />
                        </label>
                        {Object.values(closing.errors)[0] && <p className="mt-2 text-[13px] text-danger">{Object.values(closing.errors)[0]}</p>}
                        <button type="button" className="btn btn-danger btn-lg mt-4 w-full" disabled={closing.processing} onClick={() => closing.post(route('pos.shift.close'), { preserveScroll: true })}>
                            <LockKeyhole className="size-4" /> Close shift
                        </button>
                    </Panel>
                </div>
            )}
            <Panel title="Previous shifts" className="mt-6" padded={false}>
                {history.length === 0 ? <p className="px-5 py-6 text-[14px] text-stone">No closed shifts yet.</p> : (
                    <div className="overflow-x-auto">
                        <table className="table-clean">
                            <thead><tr><th>Opened</th><th>Closed</th><th className="text-right">Takings</th><th className="text-right">Expected cash</th><th className="text-right">Counted</th><th className="text-right">Variance</th><th>Notes</th></tr></thead>
                            <tbody>
                                {history.map((h) => (
                                    <tr key={h.id}>
                                        <td className="whitespace-nowrap">{dateTime(h.opened_at)}</td>
                                        <td className="tabular font-mono text-[13px]">{time(h.closed_at)}</td>
                                        <td className="text-right"><Money value={h.revenue} /></td>
                                        <td className="text-right"><Money value={h.expected_cash} /></td>
                                        <td className="text-right"><Money value={h.counted_cash} /></td>
                                        <td className={cn('tabular text-right font-mono', h.variance === 0 ? 'text-ok' : 'text-danger')}>{h.variance > 0 ? '+' : ''}{rupiah(h.variance)}</td>
                                        <td className="max-w-[200px] truncate text-[13px] text-stone">{h.notes}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </Panel>
        </StaffLayout>
    );
}
