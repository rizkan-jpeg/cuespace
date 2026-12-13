import { Link, router } from '@inertiajs/react';
import { Receipt, Search } from 'lucide-react';
import { useState } from 'react';
import { Empty, Money, PageHeader, Pagination, StatusBadge, Tabs } from '@/components/cue/ui';
import StaffLayout from '@/layouts/staff-layout';
import { label, time } from '@/lib/format';
import type { InvoiceRow, Paginated } from '@/types';

export default function PosInvoices({ invoices, scope, q, has_shift }: { invoices: Paginated<InvoiceRow>; scope: string; q: string; has_shift: boolean }) {
    const [term, setTerm] = useState(q);
    return (
        <StaffLayout title="Invoices">
            <PageHeader eyebrow="Point of sale" title="Invoices" description="Reprint receipts for this shift or today." />
            <Tabs active={scope} items={[...(has_shift ? [{ key: 'shift', label: 'This shift', href: '/pos/invoices?scope=shift' }] : []), { key: 'today', label: 'Today', href: '/pos/invoices?scope=today' }]} />
            <form className="relative mb-4 max-w-sm" onSubmit={(e) => { e.preventDefault(); router.get('/pos/invoices', { scope, q: term }, { preserveState: true }); }}>
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-stone" />
                <input className="input pl-9" placeholder="Invoice number or customer" value={term} onChange={(e) => setTerm(e.target.value)} aria-label="Search invoices" />
            </form>
            <div className="panel overflow-hidden">
                {invoices.data.length === 0 ? <Empty icon={<Receipt className="size-7" />} title="No invoices yet" /> : (
                    <div className="overflow-x-auto">
                        <table className="table-clean">
                            <thead><tr><th>Number</th><th>Time</th><th>Customer</th><th>Type</th><th>Paid with</th><th>Status</th><th className="text-right">Total</th></tr></thead>
                            <tbody>
                                {invoices.data.map((i) => (
                                    <tr key={i.id}>
                                        <td><Link href={`/invoices/${i.number}`} className="font-mono text-[13px] font-semibold text-felt hover:underline">{i.number}</Link></td>
                                        <td className="tabular font-mono text-[13px]">{time(i.paid_at)}</td>
                                        <td>{i.customer_name ?? 'Walk-in'}</td>
                                        <td>{label(i.type)}</td>
                                        <td className="text-[13px] text-stone">{i.methods.map((m) => m.replace('_sim', '').toUpperCase()).join(' + ') || '—'}</td>
                                        <td><StatusBadge status={i.status} /></td>
                                        <td className="text-right"><Money value={i.total} /></td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
                <Pagination page={invoices} />
            </div>
        </StaffLayout>
    );
}
