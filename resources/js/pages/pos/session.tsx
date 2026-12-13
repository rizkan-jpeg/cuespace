import { Link, router } from '@inertiajs/react';
import { ArrowLeft, Clock4, LoaderCircle, Pause, Play, Plus, Square, Tag, Trash2, UtensilsCrossed } from 'lucide-react';
import { useEffect, useState } from 'react';
import { playedSeconds, useNow } from '@/components/cue/hooks';
import { Cart, cartItems, cartTotal, MenuPicker } from '@/components/cue/menu-picker';
import { BillSummary, PaymentForm, PaymentLine } from '@/components/cue/payment-form';
import { Modal, Money, Panel, StatusBadge, TierMark } from '@/components/cue/ui';
import StaffLayout from '@/layouts/staff-layout';
import { clock, minutes, rupiah, time } from '@/lib/format';
import type { Bill, LiveSession, MenuCategory, Order, PoolTable } from '@/types';

interface Props {
    session: LiveSession & {
        table: PoolTable;
        customer: { id: number; name: string; tier: string | null; points: number } | null;
        ended_at: string | null;
        billed_minutes: number | null;
        pauses: { paused_at: string; resumed_at: string | null; reason: string | null }[];
        invoice: string | null;
        prepaid: number;
    };
    orders: Order[];
    preview: { pricing: { minutes: number; amount: number; segments: { label: string; minutes: number; hourly_rate: number; amount: number; happy_hour: boolean }[] }; bill: Bill };
    promo: { code: string; name: string } | null;
    menu: MenuCategory[];
    payment_methods: Record<string, string>;
}

export default function PosSession({ session: s, orders, preview, promo, menu, payment_methods }: Props) {
    const now = useNow();
    const active = s.status !== 'ended';
    const [menuOpen, setMenuOpen] = useState(false);
    const [extendOpen, setExtendOpen] = useState(false);
    const [cart, setCart] = useState<Cart>({});
    const [promoCode, setPromoCode] = useState(promo?.code ?? '');
    const [busy, setBusy] = useState<string | null>(null);
    const [lines, setLines] = useState<PaymentLine[]>([{ method: 'cash', amount: preview.bill.total, tendered: preview.bill.total }]);
    const [errors, setErrors] = useState<Record<string, string>>({});

    useEffect(() => { setLines([{ method: preview.bill.total > 0 ? 'cash' : 'cash', amount: preview.bill.total, tendered: preview.bill.total }]); }, [preview.bill.total]);

    // Running sessions: refresh the price estimate each minute.
    useEffect(() => {
        if (!active) return;
        const id = setInterval(() => router.reload({ only: ['preview', 'session'] }), 60000);
        return () => clearInterval(id);
    }, [active]);

    const act = (name: string, url: string, data: Record<string, unknown> = {}) => {
        setBusy(name);
        router.post(url, data as never, { preserveScroll: true, onError: setErrors, onSuccess: () => setErrors({}), onFinish: () => setBusy(null) });
    };
    const applyPromo = () => router.get(route('pos.sessions.show', s.code), promoCode ? { promo: promoCode } : {}, { preserveScroll: true, preserveState: true, only: ['preview', 'promo'] });
    const sum = lines.reduce((a, l) => a + (Number(l.amount) || 0), 0);

    return (
        <StaffLayout title={`${s.table.code} · ${s.code}`} wide>
            <Link href="/pos" className="mb-5 inline-flex items-center gap-1.5 text-[13.5px] text-stone hover:text-ink"><ArrowLeft className="size-4" /> Floor</Link>
            <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
                <div className="space-y-6">
                    <section className="felt-texture overflow-hidden rounded-xl text-cream">
                        <div className="flex flex-wrap items-start justify-between gap-6 p-6">
                            <div>
                                <p className="eyebrow-gold">{s.table.code} · {s.table.type === 'vip' ? 'VIP room' : 'Main hall'} · {s.code}</p>
                                <h1 className="mt-1 font-display text-[30px]">{s.table.name}</h1>
                                <p className="mt-1 flex flex-wrap items-center gap-2 text-[14px] text-cream/75">
                                    {s.customer ? <>{s.customer.name} <TierMark tier={s.customer.tier ? { name: s.customer.tier, slug: s.customer.tier.toLowerCase() } : null} className="border-cream/40 text-cream" /></> : s.name}
                                    {s.reservation_code && <span className="chip bg-brass/20 text-brass-light">Booking {s.reservation_code}</span>}
                                </p>
                            </div>
                            <div className="text-right">
                                <p className="tabular font-mono text-[56px] leading-none">{clock(playedSeconds(s, now))}</p>
                                <div className="mt-2 flex items-center justify-end gap-2"><StatusBadge status={s.status} />{s.overdue && active && <span className="chip bg-danger text-white">Over planned time</span>}</div>
                            </div>
                        </div>
                        <div className="grid grid-cols-3 border-t border-white/10 bg-night/30 text-[13px]">
                            <div className="p-4"><p className="text-cream/50">Started</p><p className="font-semibold">{time(s.started_at)}</p></div>
                            <div className="border-x border-white/10 p-4"><p className="text-cream/50">{active ? 'Planned until' : 'Ended'}</p><p className="font-semibold">{active ? time(s.expected_end) : time(s.ended_at)}</p></div>
                            <div className="p-4"><p className="text-cream/50">Paused</p><p className="font-semibold">{minutes(Math.round(s.paused_seconds / 60))} · {s.pauses.length}×</p></div>
                        </div>
                        {active && (
                            <div className="flex flex-wrap gap-2 border-t border-white/10 bg-night/50 p-4">
                                {s.status === 'running' ? (
                                    <button type="button" className="btn btn-dark-outline" disabled={!!busy} onClick={() => act('pause', route('pos.sessions.pause', s.code))}><Pause className="size-4" /> Pause clock</button>
                                ) : (
                                    <button type="button" className="btn btn-gold" disabled={!!busy} onClick={() => act('resume', route('pos.sessions.resume', s.code))}><Play className="size-4" /> Resume</button>
                                )}
                                <button type="button" className="btn btn-dark-outline" onClick={() => setExtendOpen(true)}><Clock4 className="size-4" /> Extend</button>
                                <button type="button" className="btn btn-dark-outline" onClick={() => setMenuOpen(true)}><UtensilsCrossed className="size-4" /> Add F&B</button>
                                <button type="button" className="btn ml-auto bg-cream text-night hover:bg-white" disabled={!!busy} onClick={() => act('end', route('pos.sessions.end', s.code))}>
                                    {busy === 'end' ? <LoaderCircle className="size-4 animate-spin" /> : <Square className="size-4" />} Stop clock & bill
                                </button>
                            </div>
                        )}
                    </section>
                    {Object.values(errors)[0] && <p className="rounded-md bg-danger/10 px-4 py-3 text-[14px] text-danger">{Object.values(errors)[0]}</p>}

                    <Panel title="Table time" padded={false}>
                        <table className="table-clean">
                            <thead><tr><th>Rate</th><th className="text-right">Minutes</th><th className="text-right">Per hour</th><th className="text-right">Amount</th></tr></thead>
                            <tbody>
                                {preview.pricing.segments.length === 0 && <tr><td colSpan={4} className="text-stone">Billed {minutes(preview.pricing.minutes)} (frozen at stop).</td></tr>}
                                {preview.pricing.segments.map((seg, i) => (
                                    <tr key={i}>
                                        <td>{seg.label} {seg.happy_hour && <span className="chip bg-brass/15 text-brass-deep">happy hour</span>}</td>
                                        <td className="tabular text-right font-mono">{seg.minutes}</td>
                                        <td className="tabular text-right font-mono">{rupiah(seg.hourly_rate)}</td>
                                        <td className="tabular text-right font-mono">{rupiah(seg.amount)}</td>
                                    </tr>
                                ))}
                                <tr><td className="font-semibold">Table total {preview.pricing.minutes < 30 && <span className="text-[12px] font-normal text-stone">(30-minute minimum)</span>}</td><td className="tabular text-right font-mono">{preview.pricing.minutes}</td><td /><td className="tabular text-right font-mono font-semibold">{rupiah(preview.bill.table_amount)}</td></tr>
                            </tbody>
                        </table>
                    </Panel>

                    <Panel title="Food & drinks" action={!s.invoice && <button type="button" className="btn btn-outline btn-sm" onClick={() => setMenuOpen(true)}><Plus className="size-3.5" /> Add</button>} padded={false}>
                        {orders.length === 0 ? <p className="px-5 py-6 text-[14px] text-stone">No orders on this tab.</p> : (
                            <table className="table-clean">
                                <tbody>
                                    {orders.flatMap((o) => o.items.map((i) => (
                                        <tr key={i.id}>
                                            <td>{i.quantity}× {i.name} <span className="text-[12px] text-stone">· {o.channel === 'online' ? 'member app' : o.channel} · {time(o.created_at)}</span></td>
                                            <td className="tabular text-right font-mono">{rupiah(i.line_total)}</td>
                                            <td className="w-10 text-right">
                                                {o.status === 'open' && !s.invoice && (
                                                    <button type="button" className="text-stone hover:text-danger" aria-label={`Remove ${i.name}`} onClick={() => router.delete(route('pos.orders.items.remove', [o.id, i.id]), { preserveScroll: true })}><Trash2 className="size-4" /></button>
                                                )}
                                            </td>
                                        </tr>
                                    )))}
                                </tbody>
                            </table>
                        )}
                    </Panel>
                </div>

                <aside className="space-y-6 xl:sticky xl:top-20 xl:self-start">
                    <Panel title={active ? 'Running bill (estimate)' : 'Bill'}>
                        <BillSummary bill={preview.bill} />
                        {!s.invoice && (
                            <div className="mt-4 flex gap-2">
                                <div className="relative flex-1">
                                    <Tag className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-stone" />
                                    <input className="input pl-9 uppercase" placeholder="Promo code" value={promoCode} onChange={(e) => setPromoCode(e.target.value.toUpperCase())} aria-label="Promo code" />
                                </div>
                                <button type="button" className="btn btn-outline" onClick={applyPromo}>Apply</button>
                            </div>
                        )}
                        {promo && !preview.bill.promo_error && <p className="mt-2 text-[13px] text-ok">{promo.code}: {promo.name}</p>}
                        {preview.bill.promo_error && <p className="mt-2 text-[13px] text-danger">{preview.bill.promo_error}</p>}
                    </Panel>

                    {s.invoice ? (
                        <Panel title="Paid"><Link href={route('invoices.show', s.invoice)} className="btn btn-primary w-full">View invoice {s.invoice}</Link></Panel>
                    ) : active ? (
                        <p className="rounded-lg border border-dashed border-line px-4 py-3 text-[13.5px] text-stone">Stop the clock to freeze table time, then take payment. The table is released the moment the clock stops.</p>
                    ) : (
                        <Panel title="Take payment">
                            {preview.bill.total === 0 ? (
                                <p className="mb-3 text-[14px] text-stone">Fully covered by the booking deposit. Record a zero-amount checkout.</p>
                            ) : (
                                <PaymentForm due={preview.bill.total} lines={lines} setLines={setLines} methods={payment_methods} errors={errors} />
                            )}
                            <button type="button" className="btn btn-gold btn-lg mt-4 w-full" disabled={busy === 'pay' || (preview.bill.total > 0 && sum !== preview.bill.total)}
                                onClick={() => act('pay', route('pos.sessions.checkout', s.code), { promo_code: promo && !preview.bill.promo_error ? promo.code : null, payments: preview.bill.total === 0 ? [] : lines })}>
                                {busy === 'pay' && <LoaderCircle className="size-4 animate-spin" />} Charge {rupiah(preview.bill.total)}
                            </button>
                        </Panel>
                    )}
                </aside>
            </div>

            <Modal open={menuOpen} onClose={() => setMenuOpen(false)} title="Add to tab" wide>
                <MenuPicker menu={menu} cart={cart} setCart={setCart} />
                <div className="sticky bottom-0 -mx-5 -mb-5 mt-5 flex items-center justify-between border-t border-line bg-paper px-5 py-4">
                    <Money value={cartTotal(cart, menu)} className="text-[16px]" />
                    <button type="button" className="btn btn-primary" disabled={cartItems(cart).length === 0}
                        onClick={() => router.post(route('pos.sessions.items', s.code), { items: cartItems(cart) }, { preserveScroll: true, onSuccess: () => { setCart({}); setMenuOpen(false); }, onError: setErrors })}>
                        Add to tab
                    </button>
                </div>
            </Modal>
            <Modal open={extendOpen} onClose={() => setExtendOpen(false)} title="Extend planned time">
                <p className="mb-4 text-[14px] text-stone">Currently planned until {time(s.expected_end)}. Extensions are checked against upcoming bookings on this table.</p>
                <div className="grid grid-cols-4 gap-2">
                    {[15, 30, 60, 90].map((m) => (
                        <button key={m} type="button" className="btn btn-outline" onClick={() => { setExtendOpen(false); act('extend', route('pos.sessions.extend', s.code), { minutes: m }); }}>+{minutes(m)}</button>
                    ))}
                </div>
            </Modal>
        </StaffLayout>
    );
}
