import { Link, useForm } from '@inertiajs/react';
import { ArrowLeft } from 'lucide-react';
import { Field, Money, Panel, StatusBadge, TierMark } from '@/components/cue/ui';
import StaffLayout from '@/layouts/staff-layout';
import { date, dateShort, time } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { InvoiceRow, Reservation } from '@/types';

interface Props {
    member: { id: number; name: string; email: string; phone: string | null; loyalty_points: number; lifetime_points: number; is_active: boolean; tier: { name: string; slug: string; color: string } | null; joined: string };
    ledger: { id: number; points: number; balance_after: number; reason: string; description: string | null; at: string }[];
    reservations: Reservation[];
    invoices: InvoiceRow[];
}

export default function MemberShow({ member, ledger, reservations, invoices }: Props) {
    const form = useForm({ points: 50, description: '' });
    return (
        <StaffLayout title={member.name}>
            <Link href="/admin/members" className="mb-5 inline-flex items-center gap-1.5 text-[13.5px] text-stone hover:text-ink"><ArrowLeft className="size-4" /> Members</Link>
            <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
                <div>
                    <div className="flex items-center gap-3"><h1 className="font-display text-[32px]">{member.name}</h1><TierMark tier={member.tier} /></div>
                    <p className="text-[14px] text-stone">{member.email}{member.phone ? ` · ${member.phone}` : ''} · member since {date(member.joined)}</p>
                </div>
                <div className="flex gap-3">
                    <div className="panel px-4 py-3 text-right"><p className="eyebrow">Points</p><p className="tabular font-mono text-[22px]">{member.loyalty_points.toLocaleString('id-ID')}</p></div>
                    <div className="panel px-4 py-3 text-right"><p className="eyebrow">Lifetime</p><p className="tabular font-mono text-[22px]">{member.lifetime_points.toLocaleString('id-ID')}</p></div>
                </div>
            </div>
            <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
                <div className="space-y-6">
                    <Panel title="Bookings" padded={false}>
                        <table className="table-clean"><tbody>
                            {reservations.length === 0 && <tr><td className="text-stone">No bookings.</td></tr>}
                            {reservations.map((r) => <tr key={r.id}><td className="font-mono text-[13px]">{r.code}</td><td>{dateShort(r.starts_at)} {time(r.starts_at)}</td><td>{r.table?.code}</td><td><StatusBadge status={r.status} /></td></tr>)}
                        </tbody></table>
                    </Panel>
                    <Panel title="Invoices" padded={false}>
                        <table className="table-clean"><tbody>
                            {invoices.length === 0 && <tr><td className="text-stone">No invoices.</td></tr>}
                            {invoices.map((i) => <tr key={i.id}><td><Link href={`/invoices/${i.number}`} className="font-mono text-[13px] text-felt hover:underline">{i.number}</Link></td><td className="text-stone">{date(i.paid_at)}</td><td><StatusBadge status={i.status} /></td><td className="text-right"><Money value={i.total} /></td></tr>)}
                        </tbody></table>
                    </Panel>
                </div>
                <div className="space-y-6">
                    <Panel title="Adjust points">
                        <div className="grid grid-cols-[120px_1fr] gap-3">
                            <Field label="Points" error={form.errors.points}><input className="input tabular font-mono" type="number" value={form.data.points} onChange={(e) => form.setData('points', Number(e.target.value))} /></Field>
                            <Field label="Reason" error={form.errors.description}><input className="input" value={form.data.description} onChange={(e) => form.setData('description', e.target.value)} placeholder="Goodwill: table issue" /></Field>
                        </div>
                        <p className="mt-2 text-[12.5px] text-stone">Positive values also count toward lifetime points. Logged in the audit trail.</p>
                        <button type="button" className="btn btn-primary mt-3" disabled={form.processing} onClick={() => form.post(route('admin.members.points', member.id), { preserveScroll: true, onSuccess: () => form.reset('description') })}>Apply</button>
                    </Panel>
                    <Panel title="Points ledger" padded={false}>
                        <ul className="max-h-[420px] divide-y divide-line overflow-y-auto">
                            {ledger.map((e) => (
                                <li key={e.id} className="flex items-center justify-between px-5 py-2.5 text-[13.5px]">
                                    <span><span className="block">{e.description ?? e.reason}</span><span className="text-[12px] text-stone">{date(e.at)}</span></span>
                                    <span className={cn('tabular font-mono', e.points >= 0 ? 'text-ok' : 'text-danger')}>{e.points >= 0 ? '+' : ''}{e.points}</span>
                                </li>
                            ))}
                        </ul>
                    </Panel>
                </div>
            </div>
        </StaffLayout>
    );
}
