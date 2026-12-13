import { Link } from '@inertiajs/react';
import { Receipt } from 'lucide-react';
import { Empty, Money, PageHeader, Pagination, StatusBadge } from '@/components/cue/ui';
import MemberLayout from '@/layouts/member-layout';
import { dateTime, label } from '@/lib/format';
import type { InvoiceRow, Paginated } from '@/types';

export default function CustomerInvoices({ invoices }: { invoices: Paginated<InvoiceRow> }) {
    return (
        <MemberLayout title="Receipts">
            <PageHeader eyebrow="Membership" title="Receipts" description="Every visit, deposit and entry fee. Open a receipt to download it as PDF." />
            <div className="panel overflow-hidden">
                {invoices.data.length === 0 ? <Empty icon={<Receipt className="size-7" />} title="No receipts yet" /> : (
                    <div className="overflow-x-auto">
                        <table className="table-clean">
                            <thead><tr><th>Number</th><th>Date</th><th>Type</th><th>Status</th><th className="text-right">Total</th></tr></thead>
                            <tbody>
                                {invoices.data.map((i) => (
                                    <tr key={i.id}>
                                        <td><Link href={`/invoices/${i.number}`} className="font-mono text-[13px] font-semibold text-felt hover:underline">{i.number}</Link></td>
                                        <td className="text-stone">{dateTime(i.paid_at)}</td>
                                        <td>{label(i.type)}</td>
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
        </MemberLayout>
    );
}
