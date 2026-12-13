import { Link, router } from '@inertiajs/react';
import { Coffee, LoaderCircle } from 'lucide-react';
import { useState } from 'react';
import { playedSeconds, useNow } from '@/components/cue/hooks';
import { Cart, cartItems, cartTotal, MenuPicker } from '@/components/cue/menu-picker';
import { BillSummary } from '@/components/cue/payment-form';
import { Empty, Money, Panel, StatusBadge } from '@/components/cue/ui';
import MemberLayout from '@/layouts/member-layout';
import { clock, rupiah, time } from '@/lib/format';
import type { Bill, LiveSession, MenuCategory, Order } from '@/types';

interface Props {
    session: (LiveSession & { table: { code: string; name: string; type: string } }) | null;
    orders: Order[];
    preview: { bill: Bill; minutes: number } | null;
    menu: MenuCategory[];
}

export default function MyTable({ session, orders, preview, menu }: Props) {
    const now = useNow();
    const [cart, setCart] = useState<Cart>({});
    const [sending, setSending] = useState(false);

    if (!session) {
        return (
            <MemberLayout title="My table">
                <h1 className="sr-only">My table</h1>
                <div className="panel mx-auto max-w-xl">
                    <Empty icon={<Coffee className="size-8" />} title="You're not on a table right now" action={<Link href="/book" className="btn btn-primary">Book a table</Link>}>
                        When the cashier starts your table, your live clock, running bill and table-side ordering appear here.
                    </Empty>
                </div>
            </MemberLayout>
        );
    }

    const submit = () => {
        setSending(true);
        router.post(route('my-table.order'), { items: cartItems(cart) }, { preserveScroll: true, onSuccess: () => setCart({}), onFinish: () => setSending(false) });
    };

    return (
        <MemberLayout title="My table">
            <section className="felt-texture mb-6 grid gap-6 rounded-xl p-6 text-cream md:grid-cols-[1fr_auto] md:items-end">
                <div>
                    <p className="eyebrow-gold">{session.table.code} · {session.table.type === 'vip' ? 'VIP room' : 'Main hall'}</p>
                    <h1 className="mt-1 font-display text-[34px]">{session.table.name}</h1>
                    <p className="text-[14px] text-cream/70">Started {time(session.started_at)} · {session.status === 'paused' ? 'clock paused' : `planned until ${time(session.expected_end)}`}</p>
                </div>
                <div className="text-left md:text-right">
                    <p className="tabular font-mono text-[52px] leading-none">{clock(playedSeconds(session, now))}</p>
                    <div className="mt-2"><StatusBadge status={session.status} /></div>
                </div>
            </section>

            <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
                <Panel title="Order to your table">
                    <MenuPicker menu={menu} cart={cart} setCart={setCart} />
                    <div className="mt-5 flex items-center justify-between border-t border-line pt-4">
                        <span className="tabular font-mono text-[17px]">{rupiah(cartTotal(cart, menu))}</span>
                        <button type="button" className="btn btn-primary" disabled={cartItems(cart).length === 0 || sending} onClick={submit}>
                            {sending && <LoaderCircle className="size-4 animate-spin" />} Send to the bar
                        </button>
                    </div>
                </Panel>
                <div className="space-y-6">
                    {preview && (
                        <Panel title="Running bill">
                            <BillSummary bill={preview.bill} />
                            <p className="mt-3 text-[12px] text-stone">Estimate as of page load. Table time is final when the cashier stops the clock; settle at the counter.</p>
                        </Panel>
                    )}
                    <Panel title="Your orders" padded={false}>
                        {orders.length === 0 ? <p className="px-5 py-6 text-[14px] text-stone">No orders yet.</p> : (
                            <ul className="divide-y divide-line">
                                {orders.map((o) => (
                                    <li key={o.id} className="px-5 py-3">
                                        <div className="flex items-center justify-between text-[12.5px] text-stone"><span>{time(o.created_at)} · {o.channel === 'online' ? 'from your phone' : 'by staff'}</span><Money value={o.subtotal} /></div>
                                        <p className="mt-1 text-[14px]">{o.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}</p>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </Panel>
                </div>
            </div>
        </MemberLayout>
    );
}
