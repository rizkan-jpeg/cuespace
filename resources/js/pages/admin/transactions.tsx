import { Link, router, useForm } from '@inertiajs/react';
import { useState } from 'react';
import { Empty, Modal, Money, PageHeader, Pagination, Panel, StatusBadge } from '@/components/cue/ui';
import StaffLayout from '@/layouts/staff-layout';
import { dateTime, label, rupiah } from '@/lib/format';
import type { InvoiceRow, Paginated } from '@/types';

interface Filters { q?: string; type?: string; status?: string; method?: string; from?: string; to?: string }

export default function Transactions({ invoices, totals, filters, methods, can_void }: { invoices: Paginated<InvoiceRow>; totals: { count: number; paid: number }; filters: Filters; methods: Record<string, string>; can_void: boolean }) {
    const [f, setF] = useState<Filters>(filters);
    const [target, setTarget] = useState<InvoiceRow | null>(null);
    const v = useForm({ reason: '' });
    return (
        <StaffLayout title="Transactions" wide>
            <PageHeader eyebrow="Money" title="Transactions" description={`${totals.count.toLocaleString('id-ID')} invoices match · ${rupiah(totals.paid)} paid`} />
            <form className="panel mb-4 grid gap-3 p-4 md:grid-cols-7" onSubmit={(e) => { e.preventDefault(); router.get('/admin/transactions', f as never, { preserveState: true }); }}>
                <input className="input md:col-span-2" placeholder="Number or customer" value={f.q ?? ''} onChange={(e) => setF({ ...f, q: e.target.value })} aria-label="Search" />
                <select className="input" value={f.type ?? ''} onChange={(e) => setF({ ...f, type: e.target.value })} aria-label="Type"><option value="">All types</option>{['session', 'counter', 'reservation_prepay', 'tournament_entry'].map((t) => <option key={t} value={t}>{label(t)}</option>)}</select>
                <select className="input" value={f.status ?? ''} onChange={(e) => setF({ ...f, status: e.target.value })} aria-label="Status"><option value="">Any status</option>{['paid', 'void', 'refunded'].map((t) => <option key={t} value={t}>{label(t)}</option>)}</select>
                <select className="input" value={f.method ?? ''} onChange={(e) => setF({ ...f, method: e.target.value })} aria-label="Method"><option value="">Any method</option>{Object.entries(methods).map(([k, m]) => <option key={k} value={k}>{m}</option>)}</select>
                <input className="input" type="date" value={f.from ?? ''} onChange={(e) => setF({ ...f, from: e.target.value })} aria-label="From" />
                <div className="flex gap-2"><input className="input" type="date" value={f.to ?? ''} onChange={(e) => setF({ ...f, to: e.target.value })} aria-label="To" /><button className="btn btn-primary">Go</button></div>
            </form>
            <Panel padded={false}>
                {invoices.data.length === 0 ? <Empty title="No transactions match" /> : (
                    <div className="overflow-x-auto">
                        <table className="table-clean">
                            <thead><tr><th>Number</th><th>Paid</th><th>Customer</th><th>Type</th><th>Cashier</th><th>Methods</th><th>Status</th><th className="text-right">Total</th><th /></tr></thead>
                            <tbody>
                                {invoices.data.map((i) => (
                                    <tr key={i.id}>
                                        <td><Link href={`/invoices/${i.number}`} className="font-mono text-[13px] font-semibold text-felt hover:underline">{i.number}</Link></td>
                                        <td className="text-[13px] whitespace-nowrap text-stone">{dateTime(i.paid_at)}</td>
                                        <td>{i.customer_name ?? 'Walk-in'}</td>
                                        <td className="text-[13px]">{label(i.type)}</td>
                                        <td className="text-[13px]">{i.cashier ?? 'Online'}</td>
                                        <td className="text-[12px] text-stone">{i.methods.map((m) => methods[m] ?? m).join(', ')}</td>
                                        <td><StatusBadge status={i.status} /></td>
                                        <td className="text-right"><Money value={i.total} /></td>
                                        <td className="text-right">{can_void && i.status === 'paid' && ['session', 'counter'].includes(i.type) && <button type="button" className="btn btn-ghost btn-sm text-danger" onClick={() => setTarget(i)}>Void</button>}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
                <Pagination page={invoices} />
            </Panel>
            <Modal open={!!target} onClose={() => setTarget(null)} title={`Void ${target?.number}`}>
                <p className="text-[14px] text-stone">Voiding reverses loyalty points and gives the promo use back. The invoice stays in the ledger marked void. Stock is not returned automatically; record an inventory adjustment if goods came back.</p>
                <label className="mt-4 block"><span className="field-label">Reason</span><input className="input" value={v.data.reason} onChange={(e) => v.setData('reason', e.target.value)} maxLength={200} /></label>
                {Object.values(v.errors)[0] && <p className="mt-2 text-[13px] text-danger">{Object.values(v.errors)[0]}</p>}
                <div className="mt-5 flex justify-end gap-2"><button type="button" className="btn btn-ghost" onClick={() => setTarget(null)}>Keep</button><button type="button" className="btn btn-danger" disabled={v.processing} onClick={() => v.post(route('admin.transactions.void', target!.id), { preserveScroll: true, onSuccess: () => { setTarget(null); v.reset(); } })}>Void invoice</button></div>
            </Modal>
        </StaffLayout>
    );
}
