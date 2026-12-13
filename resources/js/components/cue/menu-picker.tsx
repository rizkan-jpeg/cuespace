import { Minus, Plus, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { rupiah } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { MenuCategory, Product } from '@/types';

export type Cart = Record<number, number>;

export const cartItems = (cart: Cart) => Object.entries(cart).filter(([, q]) => q > 0).map(([id, q]) => ({ product_id: Number(id), quantity: q }));

export function cartTotal(cart: Cart, menu: MenuCategory[]) {
    const all = menu.flatMap((c) => c.products);
    return cartItems(cart).reduce((s, i) => s + (all.find((p) => p.id === i.product_id)?.price ?? 0) * i.quantity, 0);
}

/** Category tabs + product grid with steppers. Stock-aware: cannot add beyond on-hand stock. */
export function MenuPicker({ menu, cart, setCart, dense }: { menu: MenuCategory[]; cart: Cart; setCart: (c: Cart) => void; dense?: boolean }) {
    const [cat, setCat] = useState<number | 'all'>('all');
    const [q, setQ] = useState('');
    const products = useMemo(() => {
        const list = (cat === 'all' ? menu.flatMap((c) => c.products) : menu.find((c) => c.id === cat)?.products ?? []);
        const term = q.trim().toLowerCase();
        return term ? list.filter((p) => p.name.toLowerCase().includes(term) || p.sku.toLowerCase().includes(term)) : list;
    }, [menu, cat, q]);
    const step = (p: Product, d: number) => {
        const next = Math.max(0, Math.min(p.stock, (cart[p.id] ?? 0) + d));
        setCart({ ...cart, [p.id]: next });
    };

    return (
        <div>
            <div className="mb-3 flex flex-wrap items-center gap-2">
                <div className="relative min-w-[180px] flex-1">
                    <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-stone" />
                    <input className="input pl-9" placeholder="Search menu" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search menu" />
                </div>
            </div>
            <div className="mb-4 flex gap-1.5 overflow-x-auto pb-1">
                {[{ id: 'all' as const, name: 'All' }, ...menu].map((c) => (
                    <button key={c.id} type="button" onClick={() => setCat(c.id)}
                        className={cn('rounded-full border px-3 py-1 text-[13px] font-medium whitespace-nowrap transition-colors',
                            cat === c.id ? 'border-felt bg-felt text-cream' : 'border-line bg-white text-ink-soft hover:border-brass')}>
                        {c.name}
                    </button>
                ))}
            </div>
            {products.length === 0 && <p className="py-8 text-center text-[14px] text-stone">Nothing matches “{q}”.</p>}
            <div className={cn('grid gap-2.5', dense ? 'grid-cols-2 xl:grid-cols-3' : 'sm:grid-cols-2 lg:grid-cols-3')}>
                {products.map((p) => {
                    const qty = cart[p.id] ?? 0;
                    const out = p.stock <= 0;
                    return (
                        <div key={p.id} className={cn('flex flex-col rounded-lg border bg-white p-3 transition-colors', qty ? 'border-brass' : 'border-line', out && 'opacity-55')}>
                            <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                    <p className="truncate text-[14px] font-semibold">{p.name}</p>
                                    <p className="text-[12px] text-stone">{out ? 'Sold out' : p.is_low ? `Only ${p.stock} left` : p.category}</p>
                                </div>
                                <p className="tabular shrink-0 font-mono text-[13.5px]">{rupiah(p.price)}</p>
                            </div>
                            <div className="mt-3 flex items-center justify-end gap-2">
                                {qty > 0 && (
                                    <>
                                        <button type="button" className="grid size-8 place-items-center rounded-md border border-line hover:border-brass" onClick={() => step(p, -1)} aria-label={`Remove one ${p.name}`}><Minus className="size-3.5" /></button>
                                        <span className="tabular w-6 text-center font-mono text-[14px] font-semibold">{qty}</span>
                                    </>
                                )}
                                <button type="button" disabled={out || qty >= p.stock} className="grid size-8 place-items-center rounded-md bg-felt text-cream hover:bg-felt-bright disabled:opacity-40" onClick={() => step(p, 1)} aria-label={`Add one ${p.name}`}><Plus className="size-3.5" /></button>
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
