import { Link } from '@inertiajs/react';
import { ArrowLeft, Download, Printer } from 'lucide-react';
import { StatusBadge } from '@/components/cue/ui';
import RoleLayout from '@/layouts/role-layout';
import { dateTime, label, minutes, rupiah, time } from '@/lib/format';

interface Invoice {
    number: string; type: string; status: string; customer_name: string | null; cashier: string | null; total: number; paid_at: string | null;
    lines: { label: string; amount: number }[]; subtotal: number; member_discount: number; promo_discount: number; promo: string | null;
    prepaid_credit: number; tax_amount: number; points_earned: number; void_reason: string | null; voided_at: string | null;
    session: { code: string; table: string; minutes: number; started_at: string; ended_at: string | null } | null; reservation: string | null;
    payments: { method: string; label: string; amount: number; tendered: number | null; change_due: number | null; payer_label: string | null; reference: string | null }[];
}

export default function InvoiceShow({ invoice: i, back }: { invoice: Invoice; back: string }) {
    const row = (k: string, v: number, neg = false) => v !== 0 && <div className="flex justify-between"><span className="text-stone">{k}</span><span className="tabular font-mono">{neg ? '−' : ''}{rupiah(v)}</span></div>;
    return (
        <RoleLayout title={`Invoice ${i.number}`}>
            <div className="no-print mb-5 flex flex-wrap items-center justify-between gap-3">
                <Link href={back} className="inline-flex items-center gap-1.5 text-[13.5px] text-stone hover:text-ink"><ArrowLeft className="size-4" /> Back</Link>
                <div className="flex gap-2">
                    <button type="button" className="btn btn-outline" onClick={() => window.print()}><Printer className="size-4" /> Print</button>
                    <a href={route('invoices.pdf', i.number)} className="btn btn-primary"><Download className="size-4" /> PDF receipt</a>
                </div>
            </div>
            <article className="relative mx-auto max-w-[560px] overflow-hidden rounded-xl border border-line bg-white shadow-sm">
                <div className="h-1.5 bg-gradient-to-r from-felt via-brass to-felt" />
                {i.status !== 'paid' && (
                    <div className="pointer-events-none absolute top-24 right-[-40px] rotate-[18deg] border-4 border-danger px-6 py-1 font-display text-[28px] font-bold tracking-[0.2em] text-danger/70 uppercase">{i.status}</div>
                )}
                <header className="flex items-start justify-between gap-4 border-b border-dashed border-line px-7 py-6">
                    <div>
                        <p className="font-display text-[24px] font-semibold tracking-tight">CueSpace</p>
                        <p className="text-[12.5px] text-stone">Billiard & Social Club · demo venue</p>
                    </div>
                    <div className="text-right">
                        <p className="eyebrow">{label(i.type)}</p>
                        <h1 className="font-mono text-[14px] font-semibold">{i.number}</h1>
                        <div className="mt-1"><StatusBadge status={i.status} /></div>
                    </div>
                </header>
                <div className="grid grid-cols-2 gap-4 border-b border-dashed border-line px-7 py-4 text-[13.5px]">
                    <div><p className="text-stone">Billed to</p><p className="font-semibold">{i.customer_name ?? 'Walk-in guest'}</p></div>
                    <div className="text-right"><p className="text-stone">Paid</p><p className="font-semibold">{dateTime(i.paid_at)}</p></div>
                    {i.session && <div><p className="text-stone">Table</p><p className="font-semibold">{i.session.table} · {time(i.session.started_at)}–{time(i.session.ended_at)} ({minutes(i.session.minutes)})</p></div>}
                    {i.cashier && <div className="text-right"><p className="text-stone">Cashier</p><p className="font-semibold">{i.cashier}</p></div>}
                    {i.reservation && <div><p className="text-stone">Booking</p><p className="font-mono font-semibold">{i.reservation}</p></div>}
                </div>
                <div className="px-7 py-5">
                    <ul className="space-y-2 text-[14px]">
                        {i.lines.filter((l) => l.amount >= 0).map((l, n) => (
                            <li key={n} className="flex justify-between gap-4"><span>{l.label}</span><span className="tabular font-mono">{rupiah(l.amount)}</span></li>
                        ))}
                    </ul>
                    <div className="mt-4 space-y-1.5 border-t border-line pt-4 text-[14px]">
                        {row('Subtotal', i.subtotal)}
                        {row('Member discount', i.member_discount, true)}
                        {row(`Promo${i.promo ? ` ${i.promo}` : ''}`, i.promo_discount, true)}
                        {row('PB1 10% (simulated)', i.tax_amount)}
                        {row('Booking deposit applied', i.prepaid_credit, true)}
                        <div className="flex items-baseline justify-between border-t border-line pt-3">
                            <span className="font-semibold">Total</span>
                            <span className="tabular font-mono text-[24px] font-semibold">{rupiah(i.total)}</span>
                        </div>
                    </div>
                </div>
                {i.payments.length > 0 && (
                    <div className="border-t border-dashed border-line bg-paper px-7 py-4 text-[13.5px]">
                        <p className="eyebrow mb-2">Payments{i.payments.length > 1 ? ' · split bill' : ''}</p>
                        {i.payments.map((p, n) => (
                            <div key={n} className="flex justify-between gap-4 py-0.5">
                                <span>{p.label}{p.payer_label ? ` · ${p.payer_label}` : ''}{p.tendered ? <span className="text-stone"> (tendered {rupiah(p.tendered)}, change {rupiah(p.change_due ?? 0)})</span> : null}</span>
                                <span className="tabular font-mono">{rupiah(p.amount)}</span>
                            </div>
                        ))}
                    </div>
                )}
                {(i.points_earned > 0 || i.void_reason) && (
                    <div className="border-t border-line px-7 py-3 text-[13px]">
                        {i.points_earned > 0 && <p className="text-ok">+{i.points_earned} loyalty points earned</p>}
                        {i.void_reason && <p className="text-danger">{label(i.status)} {dateTime(i.voided_at)}: {i.void_reason}</p>}
                    </div>
                )}
                <footer className="border-t border-line px-7 py-3 text-center text-[11.5px] text-stone">Simulated payment · portfolio demonstration, not a tax invoice.</footer>
            </article>
        </RoleLayout>
    );
}
