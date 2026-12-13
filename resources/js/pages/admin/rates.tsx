import { router, useForm } from '@inertiajs/react';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Badge, Field, Modal, PageHeader, Panel } from '@/components/cue/ui';
import StaffLayout from '@/layouts/staff-layout';
import { rupiah, rupiahShort } from '@/lib/format';
import { cn } from '@/lib/utils';

interface Rule { id: number; table_type: string; label: string; hourly_rate: number; days: number[]; starts_at: string; ends_at: string; priority: number; is_happy_hour: boolean; is_active: boolean }
const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const blank = { table_type: 'regular', label: '', hourly_rate: 40000, days: [1, 2, 3, 4, 5, 6, 7], starts_at: '10:00', ends_at: '00:00', priority: 10, is_happy_hour: false, is_active: true };

export default function Rates({ rules, grid }: { rules: Rule[]; grid: Record<string, { day: number; hour: number; rate: number }[]> }) {
    const [editing, setEditing] = useState<Rule | 'new' | null>(null);
    const [type, setType] = useState<'regular' | 'vip'>('regular');
    const form = useForm(blank);
    const cells = grid[type] ?? [];
    const rates = cells.map((c) => c.rate);
    const [min, max] = [Math.min(...rates), Math.max(...rates)];
    const hours = [...new Set(cells.map((c) => c.hour))];
    const open = (r: Rule | 'new') => {
        setEditing(r);
        form.clearErrors();
        form.setData(r === 'new' ? blank : { ...r, starts_at: r.starts_at.slice(0, 5), ends_at: r.ends_at.slice(0, 5) });
    };
    const save = () => {
        const o = { preserveScroll: true, onSuccess: () => setEditing(null) };
        if (editing === 'new') form.post(route('admin.rates.store'), o);
        else if (editing) form.put(route('admin.rates.update', editing.id), o);
    };

    return (
        <StaffLayout title="Rates & happy hour" wide>
            <PageHeader eyebrow="Venue" title="Rates & happy hour" description="Per-minute pricing uses the highest-priority active rule for each minute. Windows can run past midnight; equal start and end means all day."
                actions={<button type="button" className="btn btn-primary" onClick={() => open('new')}><Plus className="size-4" /> Add rule</button>} />
            <Panel title="This week's hourly rate" action={
                <div className="flex rounded-md border border-line p-0.5 text-[13px]">
                    {(['regular', 'vip'] as const).map((t) => <button key={t} type="button" onClick={() => setType(t)} className={cn('rounded px-3 py-1 font-semibold', type === t ? 'bg-felt text-cream' : 'text-stone')}>{t === 'vip' ? 'VIP' : 'Regular'}</button>)}
                </div>} className="mb-6">
                <div className="overflow-x-auto">
                    <table className="w-full min-w-[720px] border-separate border-spacing-[3px] text-[11px]">
                        <thead><tr><th className="w-12" />{hours.map((h) => <th key={h} className="font-normal text-stone">{String(h).padStart(2, '0')}</th>)}</tr></thead>
                        <tbody>
                            {dayNames.map((d, i) => (
                                <tr key={d}>
                                    <td className="pr-2 font-semibold text-ink-soft">{d}</td>
                                    {hours.map((h) => {
                                        const c = cells.find((x) => x.day === i + 1 && x.hour === h)!;
                                        const t = max === min ? 0.5 : (c.rate - min) / (max - min);
                                        return <td key={h} title={`${d} ${h}:00 · ${rupiah(c.rate)}/h`} className="h-8 rounded text-center tabular font-mono" style={{ background: `rgba(18,59,42,${0.12 + t * 0.85})`, color: t > 0.45 ? '#f3ede1' : '#141a17' }}>{rupiahShort(c.rate).replace('Rp', '').replace(' rb', 'k')}</td>;
                                    })}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                <p className="mt-3 text-[12.5px] text-stone">Darker is pricier. Calculated live from the rules below by the same pricing service that bills sessions.</p>
            </Panel>
            <Panel title="Rules" padded={false}>
                <div className="overflow-x-auto">
                    <table className="table-clean">
                        <thead><tr><th>Label</th><th>Type</th><th>Days</th><th>Window</th><th className="text-right">Rate / hour</th><th className="text-right">Priority</th><th>Status</th><th /></tr></thead>
                        <tbody>
                            {rules.map((r) => (
                                <tr key={r.id} className={r.is_active ? '' : 'opacity-55'}>
                                    <td className="font-semibold">{r.label} {r.is_happy_hour && <Badge tone="gold">happy hour</Badge>}</td>
                                    <td>{r.table_type === 'vip' ? 'VIP' : 'Regular'}</td>
                                    <td className="text-[13px]">{r.days.length === 7 ? 'Every day' : r.days.map((d) => dayNames[d - 1]).join(' ')}</td>
                                    <td className="tabular font-mono text-[13px]">{r.starts_at === r.ends_at ? 'All day' : `${r.starts_at.slice(0, 5)}–${r.ends_at.slice(0, 5)}`}</td>
                                    <td className="tabular text-right font-mono">{rupiah(r.hourly_rate)}</td>
                                    <td className="tabular text-right font-mono">{r.priority}</td>
                                    <td>{r.is_active ? <Badge tone="green">active</Badge> : <Badge>off</Badge>}</td>
                                    <td className="text-right whitespace-nowrap">
                                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => open(r)}>Edit</button>
                                        <button type="button" className="btn btn-ghost btn-sm text-danger" onClick={() => router.delete(route('admin.rates.destroy', r.id), { preserveScroll: true })}>Delete</button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </Panel>
            <Modal open={!!editing} onClose={() => setEditing(null)} title={editing === 'new' ? 'Add rate rule' : 'Edit rate rule'}>
                <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Label" className="sm:col-span-2" error={form.errors.label}><input className="input" value={form.data.label} onChange={(e) => form.setData('label', e.target.value)} placeholder="Weekend prime" /></Field>
                    <Field label="Table type" error={form.errors.table_type}><select className="input" value={form.data.table_type} onChange={(e) => form.setData('table_type', e.target.value)}><option value="regular">Regular</option><option value="vip">VIP</option></select></Field>
                    <Field label="Rate per hour (Rp)" error={form.errors.hourly_rate}><input className="input tabular font-mono" type="number" step={1000} value={form.data.hourly_rate} onChange={(e) => form.setData('hourly_rate', Number(e.target.value))} /></Field>
                    <Field label="Starts" error={form.errors.starts_at}><input className="input" type="time" value={form.data.starts_at} onChange={(e) => form.setData('starts_at', e.target.value)} /></Field>
                    <Field label="Ends" error={form.errors.ends_at} hint="00:00 = midnight"><input className="input" type="time" value={form.data.ends_at} onChange={(e) => form.setData('ends_at', e.target.value)} /></Field>
                    <div className="sm:col-span-2">
                        <span className="field-label">Days</span>
                        <div className="flex flex-wrap gap-1.5">
                            {dayNames.map((d, i) => {
                                const on = form.data.days.includes(i + 1);
                                return <button key={d} type="button" onClick={() => form.setData('days', on ? form.data.days.filter((x) => x !== i + 1) : [...form.data.days, i + 1].sort())} className={cn('rounded-md border px-3 py-1.5 text-[13px] font-semibold', on ? 'border-felt bg-felt text-cream' : 'border-line bg-white')}>{d}</button>;
                            })}
                        </div>
                        {form.errors.days && <p className="mt-1 text-[12.5px] text-danger">{form.errors.days}</p>}
                    </div>
                    <Field label="Priority" error={form.errors.priority} hint="Higher wins when windows overlap. Base rate = 0."><input className="input" type="number" min={0} max={100} value={form.data.priority} onChange={(e) => form.setData('priority', Number(e.target.value))} /></Field>
                    <div className="flex flex-col justify-center gap-2 text-[14px]">
                        <label className="flex items-center gap-2"><input type="checkbox" className="size-4 accent-[#123b2a]" checked={form.data.is_happy_hour} onChange={(e) => form.setData('is_happy_hour', e.target.checked)} /> Happy hour</label>
                        <label className="flex items-center gap-2"><input type="checkbox" className="size-4 accent-[#123b2a]" checked={form.data.is_active} onChange={(e) => form.setData('is_active', e.target.checked)} /> Active</label>
                    </div>
                </div>
                <div className="mt-6 flex justify-end gap-2"><button type="button" className="btn btn-ghost" onClick={() => setEditing(null)}>Cancel</button><button type="button" className="btn btn-primary" disabled={form.processing} onClick={save}>Save rule</button></div>
            </Modal>
        </StaffLayout>
    );
}
