import { router, useForm, usePage } from '@inertiajs/react';
import { UserPlus } from 'lucide-react';
import { useState } from 'react';
import { Badge, Field, Modal, PageHeader, Panel } from '@/components/cue/ui';
import StaffLayout from '@/layouts/staff-layout';
import { label, relative } from '@/lib/format';
import type { SharedData } from '@/types';

interface Staff { id: number; name: string; email: string; phone: string | null; role: string; is_active: boolean; shifts: number; on_shift: boolean; last_login_at: string | null }

export default function StaffPage({ staff, assignable }: { staff: Staff[]; assignable: string[] }) {
    const { auth } = usePage<SharedData>().props;
    const [open, setOpen] = useState(false);
    const form = useForm({ name: '', email: '', phone: '', role: assignable[0], password: '' });
    return (
        <StaffLayout title="Staff">
            <PageHeader eyebrow="People" title="Staff" description={auth.user.role === 'owner' ? 'Owners manage admins and cashiers.' : 'Admins manage cashier accounts. Ask the owner to change admin access.'}
                actions={<button type="button" className="btn btn-primary" onClick={() => setOpen(true)}><UserPlus className="size-4" /> Add staff</button>} />
            <Panel padded={false}>
                <div className="overflow-x-auto">
                    <table className="table-clean">
                        <thead><tr><th>Name</th><th>Role</th><th>Status</th><th className="text-right">Shifts</th><th>Last sign-in</th><th /></tr></thead>
                        <tbody>
                            {staff.map((s) => {
                                const editable = s.id !== auth.user.id && assignable.includes(s.role);
                                return (
                                    <tr key={s.id} className={s.is_active ? '' : 'opacity-55'}>
                                        <td><span className="font-semibold">{s.name}</span><span className="block text-[12px] text-stone">{s.email}</span></td>
                                        <td>{editable ? (
                                            <select className="input h-8 w-auto text-[13px]" value={s.role} onChange={(e) => router.put(route('admin.staff.update', s.id), { role: e.target.value, is_active: s.is_active }, { preserveScroll: true })} aria-label={`Role for ${s.name}`}>
                                                {assignable.map((r) => <option key={r} value={r}>{label(r)}</option>)}
                                            </select>
                                        ) : <Badge tone={s.role === 'owner' ? 'ink' : s.role === 'admin' ? 'gold' : 'gray'}>{s.role}</Badge>}</td>
                                        <td>{s.on_shift ? <Badge tone="green">on shift</Badge> : s.is_active ? <Badge>active</Badge> : <Badge tone="red">deactivated</Badge>}</td>
                                        <td className="tabular text-right font-mono">{s.shifts}</td>
                                        <td className="text-[13px] text-stone">{s.last_login_at ? relative(s.last_login_at) : 'never'}</td>
                                        <td className="text-right">{editable && (
                                            <button type="button" className={`btn btn-ghost btn-sm ${s.is_active ? 'text-danger' : 'text-ok'}`} onClick={() => router.put(route('admin.staff.update', s.id), { role: s.role, is_active: !s.is_active }, { preserveScroll: true })}>
                                                {s.is_active ? 'Deactivate' : 'Reactivate'}
                                            </button>
                                        )}</td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </Panel>
            <Modal open={open} onClose={() => setOpen(false)} title="Add staff account">
                <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Full name" className="sm:col-span-2" error={form.errors.name}><input className="input" value={form.data.name} onChange={(e) => form.setData('name', e.target.value)} /></Field>
                    <Field label="Email" error={form.errors.email}><input className="input" type="email" value={form.data.email} onChange={(e) => form.setData('email', e.target.value)} /></Field>
                    <Field label="Phone" error={form.errors.phone}><input className="input" value={form.data.phone} onChange={(e) => form.setData('phone', e.target.value)} /></Field>
                    <Field label="Role" error={form.errors.role}><select className="input" value={form.data.role} onChange={(e) => form.setData('role', e.target.value)}>{assignable.map((r) => <option key={r} value={r}>{label(r)}</option>)}</select></Field>
                    <Field label="Temporary password" error={form.errors.password} hint="Share it privately; they can change it in Settings."><input className="input" type="password" autoComplete="new-password" value={form.data.password} onChange={(e) => form.setData('password', e.target.value)} /></Field>
                </div>
                <div className="mt-6 flex justify-end gap-2"><button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>Cancel</button><button type="button" className="btn btn-primary" disabled={form.processing} onClick={() => form.post(route('admin.staff.store'), { onSuccess: () => { setOpen(false); form.reset(); } })}>Create account</button></div>
            </Modal>
        </StaffLayout>
    );
}
