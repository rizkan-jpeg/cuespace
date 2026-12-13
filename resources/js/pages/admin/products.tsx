import { router, useForm } from '@inertiajs/react';
import { ImageIcon, Plus, Search } from 'lucide-react';
import { useState } from 'react';
import { Badge, Field, Modal, Money, PageHeader, Pagination } from '@/components/cue/ui';
import StaffLayout from '@/layouts/staff-layout';
import { rupiah } from '@/lib/format';
import type { Paginated, Product } from '@/types';

type Form = { product_category_id: number; sku: string; name: string; description: string; price: number; cost: number; low_stock_threshold: number; is_active: boolean; image: File | null };

export default function Products({ products, categories, filters }: { products: Paginated<Product>; categories: { id: number; name: string }[]; filters: { q?: string; category?: string } }) {
    const [q, setQ] = useState(filters.q ?? '');
    const [editing, setEditing] = useState<Product | 'new' | null>(null);
    const form = useForm<Form>({ product_category_id: categories[0]?.id ?? 0, sku: '', name: '', description: '', price: 0, cost: 0, low_stock_threshold: 10, is_active: true, image: null });
    const open = (p: Product | 'new') => {
        setEditing(p);
        form.clearErrors();
        form.setData(p === 'new'
            ? { product_category_id: categories[0]?.id ?? 0, sku: '', name: '', description: '', price: 0, cost: 0, low_stock_threshold: 10, is_active: true, image: null }
            : { product_category_id: p.category_id, sku: p.sku, name: p.name, description: p.description ?? '', price: p.price, cost: p.cost, low_stock_threshold: p.low_stock_threshold, is_active: p.is_active, image: null });
    };
    const save = () => {
        const o = { preserveScroll: true, forceFormData: true, onSuccess: () => setEditing(null) };
        if (editing === 'new') form.post(route('admin.products.store'), o);
        else if (editing) form.post(route('admin.products.update', editing.id), o);
    };
    const margin = form.data.price ? Math.round(((form.data.price - form.data.cost) / form.data.price) * 100) : 0;

    return (
        <StaffLayout title="Products">
            <PageHeader eyebrow="Catalogue" title="Products" description="Menu items and gear. Prices are tax-exclusive; stock is managed from Inventory."
                actions={<button type="button" className="btn btn-primary" onClick={() => open('new')}><Plus className="size-4" /> Add product</button>} />
            <form className="mb-4 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); router.get('/admin/products', { ...filters, q }, { preserveState: true }); }}>
                <div className="relative w-full max-w-xs"><Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-stone" /><input className="input pl-9" placeholder="Name or SKU" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search products" /></div>
                <select className="input w-auto" value={filters.category ?? ''} onChange={(e) => router.get('/admin/products', { ...filters, q, category: e.target.value }, { preserveState: true })} aria-label="Category">
                    <option value="">All categories</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
            </form>
            <div className="panel overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="table-clean">
                        <thead><tr><th /><th>Product</th><th>Category</th><th className="text-right">Price</th><th className="text-right">Cost</th><th className="text-right">Margin</th><th className="text-right">Stock</th><th>Status</th><th /></tr></thead>
                        <tbody>
                            {products.data.map((p) => (
                                <tr key={p.id} className={p.is_active ? '' : 'opacity-55'}>
                                    <td className="w-12">{p.image_url ? <img src={p.image_url} alt="" className="size-10 rounded object-cover" /> : <div className="grid size-10 place-items-center rounded bg-cream text-stone"><ImageIcon className="size-4" /></div>}</td>
                                    <td><span className="font-semibold">{p.name}</span><span className="block font-mono text-[12px] text-stone">{p.sku}</span></td>
                                    <td>{p.category}</td>
                                    <td className="text-right"><Money value={p.price} /></td>
                                    <td className="text-right text-stone"><Money value={p.cost} /></td>
                                    <td className="tabular text-right font-mono">{p.price ? Math.round(((p.price - p.cost) / p.price) * 100) : 0}%</td>
                                    <td className="text-right">{p.is_low ? <Badge tone={p.stock ? 'amber' : 'red'}>{p.stock}</Badge> : <span className="tabular font-mono">{p.stock}</span>}</td>
                                    <td>{p.is_active ? <Badge tone="green">on menu</Badge> : <Badge>hidden</Badge>}</td>
                                    <td className="text-right"><button type="button" className="btn btn-ghost btn-sm" onClick={() => open(p)}>Edit</button></td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                <Pagination page={products} />
            </div>
            <Modal open={!!editing} onClose={() => setEditing(null)} title={editing === 'new' ? 'Add product' : 'Edit product'}>
                <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Name" className="sm:col-span-2" error={form.errors.name}><input className="input" value={form.data.name} onChange={(e) => form.setData('name', e.target.value)} /></Field>
                    <Field label="SKU" error={form.errors.sku}><input className="input font-mono uppercase" value={form.data.sku} onChange={(e) => form.setData('sku', e.target.value.toUpperCase())} /></Field>
                    <Field label="Category" error={form.errors.product_category_id}><select className="input" value={form.data.product_category_id} onChange={(e) => form.setData('product_category_id', Number(e.target.value))}>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
                    <Field label="Price (Rp)" error={form.errors.price}><input className="input tabular font-mono" type="number" step={500} value={form.data.price} onChange={(e) => form.setData('price', Number(e.target.value))} /></Field>
                    <Field label="Cost (Rp)" error={form.errors.cost} hint={`Margin ${margin}%`}><input className="input tabular font-mono" type="number" step={500} value={form.data.cost} onChange={(e) => form.setData('cost', Number(e.target.value))} /></Field>
                    <Field label="Reorder point" error={form.errors.low_stock_threshold}><input className="input" type="number" min={0} value={form.data.low_stock_threshold} onChange={(e) => form.setData('low_stock_threshold', Number(e.target.value))} /></Field>
                    <Field label="Photo" error={form.errors.image} hint="JPG, PNG or WebP · max 2 MB"><input className="input pt-1.5 text-[13px]" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => form.setData('image', e.target.files?.[0] ?? null)} /></Field>
                    <Field label="Description" className="sm:col-span-2" error={form.errors.description}><textarea className="input" rows={2} maxLength={300} value={form.data.description} onChange={(e) => form.setData('description', e.target.value)} /></Field>
                    <label className="flex items-center gap-2 text-[14px] sm:col-span-2"><input type="checkbox" className="size-4 accent-[#123b2a]" checked={form.data.is_active} onChange={(e) => form.setData('is_active', e.target.checked)} /> Show on menu</label>
                </div>
                <div className="mt-6 flex justify-end gap-2"><button type="button" className="btn btn-ghost" onClick={() => setEditing(null)}>Cancel</button><button type="button" className="btn btn-primary" disabled={form.processing} onClick={save}>Save · {rupiah(form.data.price)}</button></div>
            </Modal>
        </StaffLayout>
    );
}
