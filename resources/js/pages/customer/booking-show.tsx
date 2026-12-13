import { Link, router, useForm } from '@inertiajs/react';
import { AlertTriangle, ArrowLeft, Clock, CreditCard, LoaderCircle, Trash2, UtensilsCrossed } from 'lucide-react';
import { useState } from 'react';
import { useNow } from '@/components/cue/hooks';
import { Cart, cartItems, cartTotal, MenuPicker } from '@/components/cue/menu-picker';
import { BillSummary } from '@/components/cue/payment-form';
import { Modal, Money, Panel, StatusBadge } from '@/components/cue/ui';
import MemberLayout from '@/layouts/member-layout';
import { clock, dateTime, dayLong, minutes, rupiah, time } from '@/lib/format';
import type { Bill, InvoiceRow, MenuCategory, Order, Reservation } from '@/types';

interface Props {
    booking: Reservation & { free_cancel_until: string };
    bill: Bill;
    preorder: Order | null;
    invoices: InvoiceRow[];
    menu: MenuCategory[];
    payment_methods: Record<string, string>;
}

export default function BookingShow({ booking, bill, preorder, invoices, menu, payment_methods }: Props) {
    const now = useNow();
    const pay = useForm({ method: 'qris_sim' });
    const cancel = useForm({ reason: '' });
    const [cancelOpen, setCancelOpen] = useState(false);
    const [menuOpen, setMenuOpen] = useState(false);
    const [cart, setCart] = useState<Cart>({});
    const [sending, setSending] = useState(false);
    const holdLeft = booking.hold_expires_at ? (new Date(booking.hold_expires_at).getTime() - now) / 1000 : 0;
    const freeCancel = now < new Date(booking.free_cancel_until).getTime();

    return (
        <MemberLayout title={`Booking ${booking.code}`}>
            <Link href="/bookings" className="mb-5 inline-flex items-center gap-1.5 text-[13.5px] text-stone hover:text-ink"><ArrowLeft className="size-4" /> My bookings</Link>
            <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
                <div className="space-y-6">
                    <section className="felt-texture overflow-hidden rounded-xl text-cream">
                        <div className="flex flex-wrap items-start justify-between gap-4 p-6">
                            <div>
                                <p className="eyebrow-gold">{booking.code}</p>
                                <h1 className="mt-2 font-display text-[34px] leading-tight">{booking.table?.name}</h1>
                                <p className="mt-1 text-[15px] text-cream/80">{dayLong(booking.starts_at)}</p>
                                <p className="tabular mt-0.5 font-mono text-[18px]">{time(booking.starts_at)} – {time(booking.ends_at)} <span className="text-[13px] text-cream/60">({minutes(booking.duration_minutes)})</span></p>
                            </div>
                            <StatusBadge status={booking.status} />
                        </div>
                        <div className="grid grid-cols-3 border-t border-white/10 bg-night/30 text-center text-[13px]">
                            <div className="p-3"><p className="text-cream/50">Players</p><p className="font-semibold">{booking.party_size}</p></div>
                            <div className="border-x border-white/10 p-3"><p className="text-cream/50">Table</p><p className="font-semibold">{booking.table?.code} · {booking.table?.type === 'vip' ? 'VIP' : 'Hall'}</p></div>
                            <div className="p-3"><p className="text-cream/50">Booked</p><p className="font-semibold">{dateTime(booking.created_at)}</p></div>
                        </div>
                    </section>

                    {booking.status === 'pending_payment' && (
                        <Panel title="Complete payment">
                            {holdLeft > 0 ? (
                                <>
                                    <p className="mb-4 flex items-center gap-2 text-[14px] text-warn"><Clock className="size-4" /> Table held for <span className="tabular font-mono font-semibold">{clock(holdLeft).slice(3)}</span>. Unpaid holds are released automatically.</p>
                                    <div className="grid gap-2 sm:grid-cols-3">
                                        {Object.entries(payment_methods).map(([k, v]) => (
                                            <label key={k} className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-3 text-[14px] ${pay.data.method === k ? 'border-felt bg-felt/5' : 'border-line bg-white'}`}>
                                                <input type="radio" name="method" className="accent-[#123b2a]" checked={pay.data.method === k} onChange={() => pay.setData('method', k)} /> {v}
                                            </label>
                                        ))}
                                    </div>
                                    {pay.errors.method && <p className="mt-2 text-[13px] text-danger">{pay.errors.method}</p>}
                                    <button type="button" className="btn btn-gold btn-lg mt-4 w-full" disabled={pay.processing} onClick={() => pay.post(route('bookings.pay', booking.code), { preserveScroll: true })}>
                                        {pay.processing ? <LoaderCircle className="size-4 animate-spin" /> : <CreditCard className="size-4" />} Pay {rupiah(bill.total)} (simulated)
                                    </button>
                                    <p className="mt-2 text-center text-[12px] text-stone">No real money moves. This demo records a simulated payment.</p>
                                </>
                            ) : (
                                <p className="flex items-center gap-2 text-[14px] text-danger"><AlertTriangle className="size-4" /> The hold has lapsed. It will be released shortly; please book again.</p>
                            )}
                        </Panel>
                    )}

                    {booking.status === 'confirmed' && (
                        <Panel title="Pre-order food & drinks" action={<button type="button" className="btn btn-outline btn-sm" onClick={() => setMenuOpen(true)}><UtensilsCrossed className="size-4" /> Add items</button>} padded={!!preorder}>
                            {!preorder || preorder.items.length === 0 ? (
                                <p className="px-5 py-6 text-[14px] text-stone">Order ahead and it's ready when you arrive. Pre-orders are billed with your table at check-out.</p>
                            ) : (
                                <ul className="divide-y divide-line">
                                    {preorder.items.map((i) => (
                                        <li key={i.id} className="flex items-center justify-between gap-3 py-2.5 text-[14px]">
                                            <span>{i.quantity}× {i.name}</span>
                                            <span className="flex items-center gap-3"><Money value={i.line_total} />
                                                <button type="button" className="text-stone hover:text-danger" aria-label={`Remove ${i.name}`} onClick={() => router.delete(route('bookings.preorder.remove', [booking.code, i.id]), { preserveScroll: true })}><Trash2 className="size-4" /></button>
                                            </span>
                                        </li>
                                    ))}
                                    <li className="flex justify-between pt-3 font-semibold"><span>Pre-order total</span><Money value={preorder.subtotal} /></li>
                                </ul>
                            )}
                        </Panel>
                    )}
                    {booking.cancel_reason && <Panel title="Cancellation"><p className="text-[14px] text-stone">{booking.cancel_reason}</p></Panel>}
                </div>

                <aside className="space-y-6">
                    <Panel title="Deposit">
                        <BillSummary bill={{ ...bill, prepaid_credit: 0 }} />
                        {booking.prepaid_amount > 0 && <p className="mt-3 rounded-md bg-ok/10 px-3 py-2 text-[13px] text-ok">Paid {rupiah(booking.prepaid_amount)}. It will be credited against your final bill.</p>}
                    </Panel>
                    {invoices.length > 0 && (
                        <Panel title="Receipts" padded={false}>
                            <ul className="divide-y divide-line">
                                {invoices.map((i) => (
                                    <li key={i.id} className="flex items-center justify-between px-5 py-3 text-[14px]">
                                        <Link href={`/invoices/${i.number}`} className="font-mono text-[13px] text-felt hover:underline">{i.number}</Link>
                                        <span className="flex items-center gap-2"><StatusBadge status={i.status} /><Money value={i.total} /></span>
                                    </li>
                                ))}
                            </ul>
                        </Panel>
                    )}
                    {booking.can_cancel && (
                        <div className="rounded-lg border border-line p-5">
                            <p className="text-[14px] font-semibold">Plans changed?</p>
                            <p className="mt-1 text-[13.5px] text-stone">{freeCancel ? `Free cancellation until ${dateTime(booking.free_cancel_until)}. Your deposit is refunded.` : 'The free cancellation window has passed.'}</p>
                            {freeCancel && <button type="button" className="btn btn-outline btn-sm mt-3" onClick={() => setCancelOpen(true)}>Cancel booking</button>}
                        </div>
                    )}
                </aside>
            </div>

            <Modal open={cancelOpen} onClose={() => setCancelOpen(false)} title="Cancel this booking?">
                <p className="text-[14px] text-stone">Your table will be released and any deposit refunded (simulated).</p>
                <label className="mt-4 block"><span className="field-label">Reason (optional)</span>
                    <input className="input" value={cancel.data.reason} onChange={(e) => cancel.setData('reason', e.target.value)} maxLength={200} />
                </label>
                {Object.values(cancel.errors)[0] && <p className="mt-2 text-[13px] text-danger">{Object.values(cancel.errors)[0]}</p>}
                <div className="mt-5 flex justify-end gap-2">
                    <button type="button" className="btn btn-ghost" onClick={() => setCancelOpen(false)}>Keep it</button>
                    <button type="button" className="btn btn-danger" disabled={cancel.processing} onClick={() => cancel.post(route('bookings.cancel', booking.code), { onSuccess: () => setCancelOpen(false), preserveScroll: true })}>Cancel booking</button>
                </div>
            </Modal>

            <Modal open={menuOpen} onClose={() => setMenuOpen(false)} title="Pre-order" wide>
                <MenuPicker menu={menu} cart={cart} setCart={setCart} />
                <div className="sticky bottom-0 -mx-5 -mb-5 mt-5 flex items-center justify-between border-t border-line bg-paper px-5 py-4">
                    <span className="tabular font-mono text-[16px]">{rupiah(cartTotal(cart, menu))}</span>
                    <button type="button" className="btn btn-primary" disabled={cartItems(cart).length === 0 || sending}
                        onClick={() => { setSending(true); router.post(route('bookings.preorder', booking.code), { items: cartItems(cart) }, { preserveScroll: true, onSuccess: () => { setCart({}); setMenuOpen(false); }, onFinish: () => setSending(false) }); }}>
                        Add to pre-order
                    </button>
                </div>
            </Modal>
        </MemberLayout>
    );
}
