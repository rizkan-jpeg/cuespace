import { router, useForm } from '@inertiajs/react';
import { Move, Plus, RotateCw, Save } from 'lucide-react';
import { useRef, useState } from 'react';
import { FloorPlan } from '@/components/cue/floor-plan';
import { Field, Modal, PageHeader, Panel, StatusBadge } from '@/components/cue/ui';
import StaffLayout from '@/layouts/staff-layout';
import type { PoolTable } from '@/types';

type T = PoolTable & { upcoming: number };
const blank = { code: '', name: '', type: 'regular', zone: 'Main hall', capacity: 6, status: 'available', is_active: true, notes: '' };

export default function AdminTables({ tables }: { tables: T[] }) {
    const [arrange, setArrange] = useState(false);
    const [pos, setPos] = useState(() => Object.fromEntries(tables.map((t) => [t.id, { x: t.x, y: t.y, rotation: t.rotation }])));
    const [drag, setDrag] = useState<{ id: number; dx: number; dy: number } | null>(null);
    const [editing, setEditing] = useState<T | 'new' | null>(null);
    const svg = useRef<SVGSVGElement>(null);
    const form = useForm<typeof blank>(blank);

    const toSvg = (e: React.PointerEvent) => {
        const p = svg.current!.createSVGPoint();
        p.x = e.clientX; p.y = e.clientY;
        return p.matrixTransform(svg.current!.getScreenCTM()!.inverse());
    };
    const placed = tables.map((t) => ({ ...t, ...pos[t.id] }));
    const open = (t: T | 'new') => {
        setEditing(t);
        form.clearErrors();
        form.setData(t === 'new' ? blank : { code: t.code, name: t.name, type: t.type, zone: t.zone, capacity: t.capacity, status: t.status, is_active: t.is_active, notes: t.notes ?? '' });
    };
    const save = () => {
        const opts = { preserveScroll: true, onSuccess: () => setEditing(null) };
        if (editing === 'new') form.post(route('admin.tables.store'), opts);
        else if (editing) form.put(route('admin.tables.update', editing.id), opts);
    };

    return (
        <StaffLayout title="Tables & floor" wide>
            <PageHeader eyebrow="Venue" title="Tables & floor plan" description="Edit tables, take them out of service, and arrange the floor plan members see when booking."
                actions={<>
                    {arrange ? (
                        <>
                            <button type="button" className="btn btn-ghost" onClick={() => { setArrange(false); setPos(Object.fromEntries(tables.map((t) => [t.id, { x: t.x, y: t.y, rotation: t.rotation }]))); }}>Discard</button>
                            <button type="button" className="btn btn-primary" onClick={() => router.put(route('admin.tables.layout'), { positions: Object.entries(pos).map(([id, p]) => ({ id: Number(id), ...p })) }, { preserveScroll: true, onSuccess: () => setArrange(false) })}><Save className="size-4" /> Save layout</button>
                        </>
                    ) : <button type="button" className="btn btn-outline" onClick={() => setArrange(true)}><Move className="size-4" /> Arrange floor</button>}
                    <button type="button" className="btn btn-primary" onClick={() => open('new')}><Plus className="size-4" /> Add table</button>
                </>} />

            <section className="relative mb-6 rounded-xl bg-night p-3 md:p-4">
                {arrange && <p className="mb-2 px-1 text-[13px] text-brass-light">Drag tables to move them. Double-click to rotate.</p>}
                <div className="relative">
                    <FloorPlan tables={placed} interactive={!arrange} onSelect={(ft) => open(tables.find((x) => x.code === ft.code)!)}
                        toneOf={(t) => { const full = tables.find((x) => x.code === t.code)!; return !full.is_active || full.status === 'maintenance' ? 'blocked' : full.status === 'occupied' ? 'busy' : 'free'; }}
                        caption={(t) => { const full = tables.find((x) => x.code === t.code)!; return !full.is_active ? 'inactive' : full.status; }} />
                    {arrange && (
                        <svg ref={svg} viewBox="0 0 1000 640" className="absolute inset-0 h-full w-full touch-none"
                            onPointerMove={(e) => { if (!drag) return; const p = toSvg(e); setPos((cur) => ({ ...cur, [drag.id]: { ...cur[drag.id], x: Math.round(Math.min(960, Math.max(40, p.x - drag.dx)) / 10) * 10, y: Math.round(Math.min(600, Math.max(40, p.y - drag.dy)) / 10) * 10 } })); }}
                            onPointerUp={() => setDrag(null)} onPointerLeave={() => setDrag(null)}>
                            {placed.map((t) => {
                                const [w, h] = (t.type === 'vip' ? [190, 112] : [182, 106]);
                                const [rw, rh] = t.rotation === 90 ? [h, w] : [w, h];
                                return (
                                    <rect key={t.id} x={t.x - rw / 2} y={t.y - rh / 2} width={rw} height={rh} rx="12" fill="transparent" stroke={drag?.id === t.id ? '#d6b981' : '#d6b98166'} strokeDasharray="6 5" strokeWidth="2" className="cursor-grab"
                                        onPointerDown={(e) => { (e.target as Element).setPointerCapture(e.pointerId); const p = toSvg(e); setDrag({ id: t.id, dx: p.x - t.x, dy: p.y - t.y }); }}
                                        onDoubleClick={() => setPos((cur) => ({ ...cur, [t.id]: { ...cur[t.id], rotation: cur[t.id].rotation === 90 ? 0 : 90 } }))} />
                                );
                            })}
                        </svg>
                    )}
                </div>
            </section>

            <Panel title="All tables" padded={false}>
                <div className="overflow-x-auto">
                    <table className="table-clean">
                        <thead><tr><th>Code</th><th>Name</th><th>Type</th><th>Zone</th><th className="text-right">Seats</th><th>Status</th><th className="text-right">Upcoming bookings</th><th /></tr></thead>
                        <tbody>
                            {tables.map((t) => (
                                <tr key={t.id} className={t.is_active ? '' : 'opacity-60'}>
                                    <td className="font-display text-[16px]">{t.code}</td>
                                    <td>{t.name}{t.notes && <span className="block text-[12px] text-stone">{t.notes}</span>}</td>
                                    <td>{t.type === 'vip' ? 'VIP' : 'Regular'}</td>
                                    <td>{t.zone}</td>
                                    <td className="tabular text-right font-mono">{t.capacity}</td>
                                    <td>{t.is_active ? <StatusBadge status={t.status} /> : <StatusBadge status="inactive" />}</td>
                                    <td className="tabular text-right font-mono">{t.upcoming}</td>
                                    <td className="text-right"><button type="button" className="btn btn-ghost btn-sm" onClick={() => open(t)}>Edit</button></td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </Panel>

            <Modal open={!!editing} onClose={() => setEditing(null)} title={editing === 'new' ? 'Add table' : `Edit ${editing && editing.code}`}>
                <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Code" error={form.errors.code}><input className="input uppercase" value={form.data.code} onChange={(e) => form.setData('code', e.target.value.toUpperCase())} maxLength={8} /></Field>
                    <Field label="Name" error={form.errors.name}><input className="input" value={form.data.name} onChange={(e) => form.setData('name', e.target.value)} /></Field>
                    <Field label="Type" error={form.errors.type}><select className="input" value={form.data.type} onChange={(e) => form.setData('type', e.target.value)}><option value="regular">Regular</option><option value="vip">VIP</option></select></Field>
                    <Field label="Zone" error={form.errors.zone}><input className="input" value={form.data.zone} onChange={(e) => form.setData('zone', e.target.value)} /></Field>
                    <Field label="Seats" error={form.errors.capacity}><input className="input" type="number" min={2} max={12} value={form.data.capacity} onChange={(e) => form.setData('capacity', Number(e.target.value))} /></Field>
                    {editing !== 'new' && (
                        <Field label="Status" error={form.errors.status} hint="Maintenance blocks new bookings and walk-ins.">
                            <select className="input" value={form.data.status} onChange={(e) => form.setData('status', e.target.value)}>
                                <option value="available">Available</option><option value="maintenance">Maintenance</option>{form.data.status === 'occupied' && <option value="occupied">Occupied</option>}
                            </select>
                        </Field>
                    )}
                    <Field label="Notes" className="sm:col-span-2" error={form.errors.notes}><input className="input" value={form.data.notes} onChange={(e) => form.setData('notes', e.target.value)} maxLength={200} /></Field>
                    <label className="flex items-center gap-2 text-[14px] sm:col-span-2"><input type="checkbox" className="size-4 accent-[#123b2a]" checked={form.data.is_active} onChange={(e) => form.setData('is_active', e.target.checked)} /> Active (shown on the floor and bookable)</label>
                </div>
                <div className="mt-6 flex justify-end gap-2">
                    <button type="button" className="btn btn-ghost" onClick={() => setEditing(null)}>Cancel</button>
                    <button type="button" className="btn btn-primary" disabled={form.processing} onClick={save}><RotateCw className={form.processing ? 'size-4 animate-spin' : 'hidden'} /> Save</button>
                </div>
            </Modal>
        </StaffLayout>
    );
}
