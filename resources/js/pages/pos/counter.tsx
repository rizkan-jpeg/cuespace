import { router } from '@inertiajs/react';
import { LoaderCircle, Minus, Plus, ShoppingBag, Tag } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { CustomerSearch, FoundCustomer } from '@/components/cue/customer-search';
import { postJson } from '@/components/cue/hooks';
import { Cart, cartItems, cartTotal, MenuPicker } from '@/components/cue/menu-picker';
import { BillSummary, PaymentForm, PaymentLine } from '@/components/cue/payment-form';
import { Empty, PageHeader, Panel } from '@/components/cue/ui';
import StaffLayout from '@/layouts/staff-layout';
import { rupiah } from '@/lib/format';
import type { Bill, MenuCategory } from '@/types';

export default function Counter({ menu, payment_methods, tax_percent }: { menu: MenuCategory[]; payment_methods: Record<string, string>; tax_percent: number }) {
    const [cart, setCart] = useState<Cart>({});
    const [member, setMember] = useState<FoundCustomer | null>(null);
    const [promo, setPromo] = useState('');
    const [promoMsg, setPromoMsg] = useState<{ ok: boolean; message: string } | null>(null);
    const [serverBill, setServerBill] = useState<Bill | null>(null);
    const [lines, setLines] = useState<PaymentLine[]>([]);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [busy, setBusy] = useState(false);
    const all = useMemo(() => menu.flatMap((c) => c.products), [menu]);
    const fnb = cartTotal(cart, menu);

    // Local estimate (no member/promo); the server-quoted bill replaces it when a member or promo is applied.
    const local: Bill = useMemo(() => {
        const tax = Math.round(fnb * tax_percent / 100);
        const total = Math.ceil((fnb + tax) / 500) * 500;
        return { table_amount: 0, fnb_amount: fnb, other_amount: 0, subtotal: fnb, member_discount: 0, promo_discount: 0, tax_amount: tax, gross: total, prepaid_credit: 0, total, promo_error: null };
    }, [fnb, tax_percent]);

    useEffect(() => {
        if (!fnb || (!member && !promo)) { setServerBill(null); return; }
        const t = setTimeout(() => {
            postJson<{ ok: boolean; message: string; bill?: Bill }>(route('pos.lookup.promo'), { code: promo || null, table: 0, fnb, customer_id: member?.id ?? null })
                .then((r) => { setServerBill(r.bill ?? null); setPromoMsg(promo ? { ok: r.ok, message: r.message } : null); })
                .catch(() => setServerBill(null));
        }, 300);
        return () => clearTimeout(t);
    }, [fnb, member, promo]);

    const bill = serverBill ?? local;
    useEffect(() => { setLines([{ method: 'cash', amount: bill.total, tendered: bill.total }]); }, [bill.total]);

    const submit = () => {
        setBusy(true);
        router.post(route('pos.counter.store'), { items: cartItems(cart), customer_id: member?.id ?? null, promo_code: promoMsg?.ok ? promo : null, payments: lines } as never,
            { onError: setErrors, onFinish: () => setBusy(false) });
    };
    const sum = lines.reduce((a, l) => a + (Number(l.amount) || 0), 0);

    return (
        <StaffLayout title="Counter sale" wide>
            <PageHeader eyebrow="Point of sale" title="Counter sale" description="Food, drinks and gear without a table. Stock is deducted the moment the sale is paid." />
            <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_400px]">
                <Panel title="Menu"><MenuPicker menu={menu} cart={cart} setCart={setCart} dense /></Panel>
                <aside className="space-y-6 xl:sticky xl:top-20 xl:self-start">
                    <Panel title="Ticket" padded={false}>
                        {cartItems(cart).length === 0 ? <Empty icon={<ShoppingBag className="size-7" />} title="Empty ticket">Tap items on the menu to add them.</Empty> : (
                            <ul className="divide-y divide-line">
                                {cartItems(cart).map((i) => {
                                    const p = all.find((x) => x.id === i.product_id)!;
                                    return (
                                        <li key={i.product_id} className="flex items-center gap-3 px-5 py-2.5 text-[14px]">
                                            <span className="flex-1 truncate">{p.name}</span>
                                            <button type="button" className="grid size-7 place-items-center rounded border border-line" onClick={() => setCart({ ...cart, [p.id]: i.quantity - 1 })} aria-label="Less"><Minus className="size-3" /></button>
                                            <span className="tabular w-5 text-center font-mono">{i.quantity}</span>
                                            <button type="button" className="grid size-7 place-items-center rounded border border-line" disabled={i.quantity >= p.stock} onClick={() => setCart({ ...cart, [p.id]: i.quantity + 1 })} aria-label="More"><Plus className="size-3" /></button>
                                            <span className="tabular w-24 text-right font-mono">{rupiah(p.price * i.quantity)}</span>
                                        </li>
                                    );
                                })}
                            </ul>
                        )}
                        <div className="space-y-3 border-t border-line p-5">
                            <CustomerSearch value={member} onChange={setMember} />
                            <div className="relative">
                                <Tag className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-stone" />
                                <input className="input pl-9 uppercase" placeholder="Promo code" value={promo} onChange={(e) => setPromo(e.target.value.toUpperCase())} aria-label="Promo code" />
                            </div>
                            {promoMsg && <p className={`text-[13px] ${promoMsg.ok ? 'text-ok' : 'text-danger'}`}>{promoMsg.message}</p>}
                            <BillSummary bill={bill} />
                        </div>
                    </Panel>
                    {fnb > 0 && (
                        <Panel title="Payment">
                            <PaymentForm due={bill.total} lines={lines} setLines={setLines} methods={payment_methods} errors={errors} />
                            {Object.entries(errors).filter(([k]) => !k.startsWith('payments')).map(([k, v]) => <p key={k} className="mt-2 text-[13px] text-danger">{v}</p>)}
                            <button type="button" className="btn btn-gold btn-lg mt-4 w-full" disabled={busy || sum !== bill.total} onClick={submit}>
                                {busy && <LoaderCircle className="size-4 animate-spin" />} Charge {rupiah(bill.total)}
                            </button>
                        </Panel>
                    )}
                </aside>
            </div>
        </StaffLayout>
    );
}
