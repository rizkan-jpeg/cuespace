import { useForm } from '@inertiajs/react';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Badge, Field, Modal, Money, PageHeader, Panel } from '@/components/cue/ui';
import StaffLayout from '@/layouts/staff-layout';
import { date, rupiah } from '@/lib/format';

interface Promo { id: number; code: string; name: string; type: 'percent' | 'fixed'; value: number; applies_to: string; min_spend: number; max_discount: number | null; starts_at: string | null; ends_at: string | null; usage_limit: number | null; used_count: number; is_active: boolean; state: string; discount_given: number }
const blank = { code: '', name: '', type: 'percent', value: 10, applies_to: 'all', min_spend: 0, max_discount: '' as number | string, starts_at: '', ends_at: '', usage_limit: '' as number | string, is_active: true };

export default function Promos({ promos }: { promos: Promo[] }) {
    const [editing, setEditing] = useState<Promo | 'new' | null>(null);
    const form = useForm(blank);
    const open = (p: Promo | 'new') => {
        setEditing(p);
        form.clearErrors();
        form.setData(p === 'new' ? blank : { ...p, max_discount: p.max_discount ?? '', usage_limit: p.usage_limit ?? '', starts_at: p.starts_at?.slice(0, 10) ?? '', ends_at: p.ends_at?.slice(0, 10) ?? '' });
    };
    const save = () => {
        form.transform((d) => ({ ...d, max_discount: d.max_discount === '' ? null : d.max_discount, usage_limit: d.usage_limit === '' ? null : d.usage_limit, starts_at: d.starts_at || null, ends_at: d.ends_at ? `${d.ends_at} 23:59:59` : null }));
        const o = { preserveScroll: true, onSuccess: () => setEditing(null) };
        if (editing === 'new') form.post(route('admin.promos.store'), o);
        else if (editing) form.put(route('admin.promos.update', editing.id), o);
    };
    return (
        <StaffLayout title="Promos">
            <PageHeader eyebrow="Catalogue" title="Promo codes" description="Applied after member discounts and before tax. Usage counts only on paid invoices; voids give the use back."
                actions={<button type="button" className="btn btn-primary" onClick={() => open('new')}><Plus className="size-4" /> New promo</button>} />
            <Panel padded={false}>
                <div className="overflow-x-auto">
                    <table className="table-clean">
                        <thead><tr><th>Code</th><th>Offer</th><th>Applies to</th><th>Valid</th><th className="text-right">Used</th><th className="text-right">Discount given</th><th>State</th><th /></tr></thead>
                        <tbody>
                            {promos.map((p) => (
                                <tr key={p.id}>
                                    <td><span className="font-mono font-semibold">{p.code}</span><span className="block text-[12px] text-stone">{p.name}</span></td>
                                    <td className="text-[13.5px]">{p.type === 'percent' ? `${p.value}% off` : `${rupiah(p.value)} off`}{p.min_spend ? ` · min ${rupiah(p.min_spend)}` : ''}{p.max_discount ? ` · cap ${rupiah(p.max_discount)}` : ''}</td>
                                    <td>{p.applies_to === 'all' ? 'Whole bill' : p.applies_to === 'fnb' ? 'Food & drink' : 'Table time'}</td>
                                    <td className="text-[13px] text-stone">{p.starts_at ? date(p.starts_at) : 'now'} – {p.ends_at ? date(p.ends_at) : 'open'}</td>
                                    <td className="tabular text-right font-mono">{p.used_count}{p.usage_limit ? `/${p.usage_limit}` : ''}</td>
                                    <td className="text-right"><Money value={p.discount_given} /></td>
                                    <td>{p.state === 'Active' ? <Badge tone="green">active</Badge> : <Badge tone="gray">{p.state.replace('This promo ', '').replace('.', '')}</Badge>}</td>
                                    <td className="text-right"><button type="button" className="btn btn-ghost btn-sm" onClick={() => open(p)}>Edit</button></td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </Panel>
            <Modal open={!!editing} onClose={() => setEditing(null)} title={editing === 'new' ? 'New promo' : 'Edit promo'}>
                <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Code" error={form.errors.code}><input className="input font-mono uppercase" value={form.data.code} onChange={(e) => form.setData('code', e.target.value.toUpperCase())} /></Field>
                    <Field label="Name" error={form.errors.name}><input className="input" value={form.data.name} onChange={(e) => form.setData('name', e.target.value)} /></Field>
                    <Field label="Type" error={form.errors.type}><select className="input" value={form.data.type} onChange={(e) => form.setData('type', e.target.value)}><option value="percent">Percent</option><option value="fixed">Fixed amount</option></select></Field>
                    <Field label={form.data.type === 'percent' ? 'Percent off' : 'Amount off (Rp)'} error={form.errors.value}><input className="input tabular font-mono" type="number" value={form.data.value} onChange={(e) => form.setData('value', Number(e.target.value))} /></Field>
                    <Field label="Applies to" error={form.errors.applies_to}><select className="input" value={form.data.applies_to} onChange={(e) => form.setData('applies_to', e.target.value)}><option value="all">Whole bill</option><option value="table">Table time</option><option value="fnb">Food & drink</option></select></Field>
                    <Field label="Minimum spend (Rp)" error={form.errors.min_spend}><input className="input tabular font-mono" type="number" value={form.data.min_spend} onChange={(e) => form.setData('min_spend', Number(e.target.value))} /></Field>
                    <Field label="Max discount (Rp)" error={form.errors.max_discount} hint="Blank = no cap"><input className="input tabular font-mono" type="number" value={form.data.max_discount} onChange={(e) => form.setData('max_discount', e.target.value)} /></Field>
                    <Field label="Usage limit" error={form.errors.usage_limit} hint="Blank = unlimited"><input className="input" type="number" value={form.data.usage_limit} onChange={(e) => form.setData('usage_limit', e.target.value)} /></Field>
                    <Field label="Starts" error={form.errors.starts_at}><input className="input" type="date" value={form.data.starts_at} onChange={(e) => form.setData('starts_at', e.target.value)} /></Field>
                    <Field label="Ends" error={form.errors.ends_at}><input className="input" type="date" value={form.data.ends_at} onChange={(e) => form.setData('ends_at', e.target.value)} /></Field>
                    <label className="flex items-center gap-2 text-[14px] sm:col-span-2"><input type="checkbox" className="size-4 accent-[#123b2a]" checked={form.data.is_active} onChange={(e) => form.setData('is_active', e.target.checked)} /> Active</label>
                </div>
                <div className="mt-6 flex justify-end gap-2"><button type="button" className="btn btn-ghost" onClick={() => setEditing(null)}>Cancel</button><button type="button" className="btn btn-primary" disabled={form.processing} onClick={save}>Save promo</button></div>
            </Modal>
        </StaffLayout>
    );
}
