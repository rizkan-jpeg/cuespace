import { router, useForm } from '@inertiajs/react';
import { CalendarSearch } from 'lucide-react';
import { useState } from 'react';
import { Empty, Modal, Money, PageHeader, Pagination, StatusBadge } from '@/components/cue/ui';
import StaffLayout from '@/layouts/staff-layout';
import { dateShort, label, time } from '@/lib/format';
import type { Paginated, Reservation } from '@/types';

interface Filters { q?: string; status?: string; table?: string; from?: string; to?: string; sort: string; dir?: string }

export default function AdminReservations({ reservations, filters, tables, counts }: { reservations: Paginated<Reservation>; filters: Filters; tables: string[]; counts: Record<string, number> }) {
    const [f, setF] = useState<Filters>(filters);
    const [cancelling, setCancelling] = useState<Reservation | null>(null);
    const cancel = useForm({ reason: '' });
    const apply = (next: Partial<Filters> = {}) => router.get('/admin/reservations', { ...f, ...next } as never, { preserveState: true, preserveScroll: true });
    const sortBy = (col: string) => apply({ sort: col, dir: f.sort === col && f.dir !== 'asc' ? 'asc' : 'desc' });

    return (
        <StaffLayout title="Reservations">
            <PageHeader eyebrow="Venue" title="Reservations" description="Search, filter and cancel bookings. Cancellations refund the deposit and notify the member." />
            <div className="mb-4 flex flex-wrap gap-2">
                {['confirmed', 'pending_payment', 'checked_in', 'completed', 'cancelled', 'no_show', 'expired'].map((s) => (
                    <button key={s} type="button" onClick={() => { setF({ ...f, status: f.status === s ? '' : s }); apply({ status: f.status === s ? '' : s }); }}
                        className={`rounded-full border px-3 py-1 text-[12.5px] font-semibold ${f.status === s ? 'border-felt bg-felt text-cream' : 'border-line bg-white text-ink-soft hover:border-brass'}`}>
                        {label(s)} <span className="tabular ml-1 opacity-60">{counts[s] ?? 0}</span>
                    </button>
                ))}
            </div>
            <form className="panel mb-4 grid gap-3 p-4 md:grid-cols-[1.5fr_1fr_1fr_1fr_auto]" onSubmit={(e) => { e.preventDefault(); apply(); }}>
                <input className="input" placeholder="Code, name or email" value={f.q ?? ''} onChange={(e) => setF({ ...f, q: e.target.value })} aria-label="Search" />
                <select className="input" value={f.table ?? ''} onChange={(e) => setF({ ...f, table: e.target.value })} aria-label="Table"><option value="">All tables</option>{tables.map((t) => <option key={t}>{t}</option>)}</select>
                <input className="input" type="date" value={f.from ?? ''} onChange={(e) => setF({ ...f, from: e.target.value })} aria-label="From date" />
                <input className="input" type="date" value={f.to ?? ''} onChange={(e) => setF({ ...f, to: e.target.value })} aria-label="To date" />
                <div className="flex gap-2"><button className="btn btn-primary">Filter</button><button type="button" className="btn btn-ghost" onClick={() => router.get('/admin/reservations')}>Reset</button></div>
            </form>
            <div className="panel overflow-hidden">
                {reservations.data.length === 0 ? <Empty icon={<CalendarSearch className="size-7" />} title="No reservations match" /> : (
                    <div className="overflow-x-auto">
                        <table className="table-clean">
                            <thead><tr>
                                <th>Code</th>
                                <th><button type="button" onClick={() => sortBy('starts_at')} className="uppercase">When {f.sort === 'starts_at' && (f.dir === 'asc' ? '↑' : '↓')}</button></th>
                                <th>Member</th><th>Table</th><th>Status</th>
                                <th className="text-right"><button type="button" onClick={() => sortBy('quoted_amount')} className="uppercase">Quote {f.sort === 'quoted_amount' && (f.dir === 'asc' ? '↑' : '↓')}</button></th>
                                <th />
                            </tr></thead>
                            <tbody>
                                {reservations.data.map((r) => (
                                    <tr key={r.id}>
                                        <td className="font-mono text-[13px] font-semibold">{r.code}</td>
                                        <td className="whitespace-nowrap">{dateShort(r.starts_at)} <span className="text-stone">{time(r.starts_at)}–{time(r.ends_at)}</span></td>
                                        <td>{r.customer?.name}<span className="block text-[12px] text-stone">{r.customer?.email}</span></td>
                                        <td>{r.table?.code}</td>
                                        <td><StatusBadge status={r.status} /></td>
                                        <td className="text-right"><Money value={r.quoted_amount} /></td>
                                        <td className="text-right">{['pending_payment', 'confirmed'].includes(r.status) && <button type="button" className="btn btn-ghost btn-sm text-danger" onClick={() => setCancelling(r)}>Cancel</button>}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
                <Pagination page={reservations} />
            </div>
            <Modal open={!!cancelling} onClose={() => setCancelling(null)} title={`Cancel ${cancelling?.code}`}>
                <p className="text-[14px] text-stone">The member is notified and any deposit is refunded (simulated). This cannot be undone.</p>
                <label className="mt-4 block"><span className="field-label">Reason (shown to the member)</span>
                    <input className="input" value={cancel.data.reason} onChange={(e) => cancel.setData('reason', e.target.value)} maxLength={200} placeholder="Table maintenance" />
                </label>
                {cancel.errors.reason && <p className="mt-1 text-[13px] text-danger">{cancel.errors.reason}</p>}
                <div className="mt-5 flex justify-end gap-2">
                    <button type="button" className="btn btn-ghost" onClick={() => setCancelling(null)}>Keep</button>
                    <button type="button" className="btn btn-danger" disabled={cancel.processing} onClick={() => cancel.post(route('admin.reservations.cancel', cancelling!.id), { preserveScroll: true, onSuccess: () => { setCancelling(null); cancel.reset(); } })}>Cancel & refund</button>
                </div>
            </Modal>
        </StaffLayout>
    );
}
