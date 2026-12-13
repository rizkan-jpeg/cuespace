import { useForm } from '@inertiajs/react';
import { PackagePlus } from 'lucide-react';
import { useState } from 'react';
import { Badge, Field, Modal, Money, PageHeader, Pagination, Panel, Stat, Tabs } from '@/components/cue/ui';
import StaffLayout from '@/layouts/staff-layout';
import { dateTime, label, rupiah } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Paginated, Product } from '@/types';

interface Movement { id: number; product: string; sku: string; type: string; quantity: number; stock_after: number; note: string | null; user: string | null; at: string }

export default function Inventory({ products, movements, type }: { products: (Product & { stock_value: number })[]; movements: Paginated<Movement>; type: string | null }) {
    const [target, setTarget] = useState<Product | null>(null);
    const form = useForm({ type: 'restock', quantity: 24, note: '' });
    const low = products.filter((p) => p.is_low);
    return (
        <StaffLayout title="Inventory" wide>
            <PageHeader eyebrow="Catalogue" title="Inventory" description="Every stock change is written to a ledger: sales, restocks, adjustments and returns from cancelled orders." />
            <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
                <Stat label="Products" value={products.length} />
                <Stat label="Stock value (at cost)" value={rupiah(products.reduce((s, p) => s + p.stock_value, 0))} />
                <Stat label="Below reorder point" value={low.length} />
                <Stat label="Sold out" value={products.filter((p) => p.stock === 0).length} />
            </div>
            <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
                <Panel title="Stock on hand" padded={false}>
                    <div className="max-h-[640px] overflow-y-auto">
                        <table className="table-clean">
                            <thead className="sticky top-0"><tr><th>Product</th><th className="text-right">On hand</th><th className="text-right">Reorder at</th><th /></tr></thead>
                            <tbody>
                                {products.map((p) => (
                                    <tr key={p.id}>
                                        <td><span className="font-semibold">{p.name}</span><span className="block text-[12px] text-stone">{p.category} · {p.sku}</span></td>
                                        <td className="text-right">{p.is_low ? <Badge tone={p.stock ? 'amber' : 'red'}>{p.stock}</Badge> : <span className="tabular font-mono">{p.stock}</span>}</td>
                                        <td className="tabular text-right font-mono text-stone">{p.low_stock_threshold}</td>
                                        <td className="text-right"><button type="button" className="btn btn-outline btn-sm" onClick={() => { setTarget(p); form.reset(); form.clearErrors(); }}><PackagePlus className="size-3.5" /> Adjust</button></td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </Panel>
                <Panel title="Stock ledger" padded={false}>
                    <div className="px-5 pt-3">
                        <Tabs active={type ?? 'all'} items={[{ key: 'all', label: 'All', href: '/admin/inventory' }, ...['sale', 'restock', 'adjustment', 'return'].map((t) => ({ key: t, label: label(t), href: `/admin/inventory?type=${t}` }))]} />
                    </div>
                    <div className="overflow-x-auto">
                        <table className="table-clean">
                            <thead><tr><th>When</th><th>Product</th><th>Type</th><th className="text-right">Change</th><th className="text-right">After</th><th>By</th></tr></thead>
                            <tbody>
                                {movements.data.map((m) => (
                                    <tr key={m.id}>
                                        <td className="text-[13px] whitespace-nowrap text-stone">{dateTime(m.at)}</td>
                                        <td>{m.product}{m.note && <span className="block text-[12px] text-stone">{m.note}</span>}</td>
                                        <td><Badge tone={m.type === 'sale' ? 'gray' : m.type === 'restock' ? 'green' : m.type === 'return' ? 'gold' : 'amber'}>{m.type}</Badge></td>
                                        <td className={cn('tabular text-right font-mono', m.quantity > 0 ? 'text-ok' : 'text-danger')}>{m.quantity > 0 ? '+' : ''}{m.quantity}</td>
                                        <td className="tabular text-right font-mono">{m.stock_after}</td>
                                        <td className="text-[13px]">{m.user ?? '—'}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    <Pagination page={movements} />
                </Panel>
            </div>
            <Modal open={!!target} onClose={() => setTarget(null)} title={`Adjust ${target?.name}`}>
                <p className="mb-4 text-[14px] text-stone">On hand: <span className="tabular font-mono font-semibold text-ink">{target?.stock}</span> · cost <Money value={target?.cost ?? 0} /></p>
                <div className="mb-4 grid grid-cols-2 gap-2">
                    {[['restock', 'Receive delivery'], ['adjustment', 'Correction / write-off']].map(([k, v]) => (
                        <button key={k} type="button" onClick={() => form.setData('type', k)} className={cn('rounded-md border px-3 py-2 text-[14px] font-semibold', form.data.type === k ? 'border-felt bg-felt text-cream' : 'border-line bg-white')}>{v}</button>
                    ))}
                </div>
                <Field label={form.data.type === 'restock' ? 'Units received' : 'Change (negative to remove)'} error={form.errors.quantity}>
                    <input className="input tabular font-mono" type="number" value={form.data.quantity} onChange={(e) => form.setData('quantity', Number(e.target.value))} />
                </Field>
                <Field label={form.data.type === 'adjustment' ? 'Reason (required)' : 'Note'} className="mt-3" error={form.errors.note}>
                    <input className="input" value={form.data.note} onChange={(e) => form.setData('note', e.target.value)} maxLength={160} placeholder={form.data.type === 'adjustment' ? 'Broken bottle, stock count…' : 'Supplier invoice no.'} />
                </Field>
                <p className="mt-3 text-[13px] text-stone">New stock: <span className="tabular font-mono font-semibold text-ink">{(target?.stock ?? 0) + (form.data.quantity || 0)}</span></p>
                <div className="mt-5 flex justify-end gap-2">
                    <button type="button" className="btn btn-ghost" onClick={() => setTarget(null)}>Cancel</button>
                    <button type="button" className="btn btn-primary" disabled={form.processing} onClick={() => form.post(route('admin.inventory.store', target!.id), { preserveScroll: true, onSuccess: () => setTarget(null) })}>Record</button>
                </div>
            </Modal>
        </StaffLayout>
    );
}
