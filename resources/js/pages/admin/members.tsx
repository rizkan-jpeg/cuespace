import { Link, router, useForm } from '@inertiajs/react';
import { Search } from 'lucide-react';
import { useState } from 'react';
import { Field, Modal, Money, PageHeader, Pagination, Panel, TierMark } from '@/components/cue/ui';
import StaffLayout from '@/layouts/staff-layout';
import { date, relative } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Paginated } from '@/types';

interface Member { id: number; name: string; email: string; phone: string | null; tier: { name: string; slug: string; color: string } | null; points: number; lifetime: number; spent: number; visits: number; is_active: boolean; joined: string; last_login_at: string | null }
interface Tier { id: number; name: string; slug: string; min_points: number; table_discount_percent: number; fnb_discount_percent: number; points_multiplier: number; booking_window_days: number; perks: string[] | null; members_count: number }

export default function Members({ members, tiers, filters }: { members: Paginated<Member>; tiers: Tier[]; filters: { q?: string; tier?: string; sort: string } }) {
    const [q, setQ] = useState(filters.q ?? '');
    const [tier, setTier] = useState<Tier | null>(null);
    const form = useForm({ table_discount_percent: 0, fnb_discount_percent: 0, points_multiplier: 1, booking_window_days: 7, perks: [] as string[] });
    const go = (next: Record<string, string>) => router.get('/admin/members', { ...filters, q, ...next }, { preserveState: true });

    return (
        <StaffLayout title="Members" wide>
            <PageHeader eyebrow="People" title="Members" description="Tiers are assigned automatically from lifetime points. Click a tier to tune its benefits." />
            <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {tiers.map((t) => (
                    <button key={t.id} type="button" onClick={() => { setTier(t); form.setData({ table_discount_percent: t.table_discount_percent, fnb_discount_percent: t.fnb_discount_percent, points_multiplier: t.points_multiplier, booking_window_days: t.booking_window_days, perks: t.perks ?? [] }); }}
                        className={cn('rounded-lg border bg-white p-4 text-left transition-colors hover:border-brass', String(t.id) === filters.tier && 'border-felt')}>
                        <div className="flex items-center justify-between"><TierMark tier={t} /><span className="tabular font-mono text-[20px]">{t.members_count}</span></div>
                        <p className="mt-2 text-[12.5px] text-stone">{t.min_points ? `${t.min_points}+ pts` : 'Entry'} · {t.table_discount_percent}% tables · {t.points_multiplier}× pts</p>
                    </button>
                ))}
            </div>
            <form className="mb-4 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); go({}); }}>
                <div className="relative w-full max-w-xs"><Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-stone" /><input className="input pl-9" placeholder="Name, email or phone" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search members" /></div>
                <select className="input w-auto" value={filters.tier ?? ''} onChange={(e) => go({ tier: e.target.value })} aria-label="Tier"><option value="">All tiers</option>{tiers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
                <select className="input w-auto" value={filters.sort} onChange={(e) => go({ sort: e.target.value })} aria-label="Sort">
                    <option value="lifetime_points">Most points</option><option value="created_at">Newest</option><option value="last_login_at">Recently active</option><option value="name">Name</option>
                </select>
            </form>
            <Panel padded={false}>
                <div className="overflow-x-auto">
                    <table className="table-clean">
                        <thead><tr><th>Member</th><th>Tier</th><th className="text-right">Points</th><th className="text-right">Lifetime</th><th className="text-right">Visits</th><th className="text-right">Spent</th><th>Joined</th><th>Last seen</th></tr></thead>
                        <tbody>
                            {members.data.map((m) => (
                                <tr key={m.id}>
                                    <td><Link href={`/admin/members/${m.id}`} className="font-semibold hover:text-felt">{m.name}</Link><span className="block text-[12px] text-stone">{m.email}</span></td>
                                    <td><TierMark tier={m.tier} /></td>
                                    <td className="tabular text-right font-mono">{m.points.toLocaleString('id-ID')}</td>
                                    <td className="tabular text-right font-mono text-stone">{m.lifetime.toLocaleString('id-ID')}</td>
                                    <td className="tabular text-right font-mono">{m.visits}</td>
                                    <td className="text-right"><Money value={m.spent} /></td>
                                    <td className="text-[13px] text-stone">{date(m.joined)}</td>
                                    <td className="text-[13px] text-stone">{m.last_login_at ? relative(m.last_login_at) : '—'}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                <Pagination page={members} />
            </Panel>
            <Modal open={!!tier} onClose={() => setTier(null)} title={`${tier?.name} tier benefits`}>
                <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Table discount %" error={form.errors.table_discount_percent}><input className="input" type="number" min={0} max={50} value={form.data.table_discount_percent} onChange={(e) => form.setData('table_discount_percent', Number(e.target.value))} /></Field>
                    <Field label="F&B discount %" error={form.errors.fnb_discount_percent}><input className="input" type="number" min={0} max={50} value={form.data.fnb_discount_percent} onChange={(e) => form.setData('fnb_discount_percent', Number(e.target.value))} /></Field>
                    <Field label="Points multiplier" error={form.errors.points_multiplier}><input className="input" type="number" step={0.25} min={1} max={5} value={form.data.points_multiplier} onChange={(e) => form.setData('points_multiplier', Number(e.target.value))} /></Field>
                    <Field label="Booking window (days)" error={form.errors.booking_window_days}><input className="input" type="number" min={1} max={60} value={form.data.booking_window_days} onChange={(e) => form.setData('booking_window_days', Number(e.target.value))} /></Field>
                    <Field label="Perks (one per line)" className="sm:col-span-2" error={form.errors.perks}><textarea className="input" rows={3} value={form.data.perks.join('\n')} onChange={(e) => form.setData('perks', e.target.value.split('\n').filter(Boolean))} /></Field>
                </div>
                <div className="mt-6 flex justify-end gap-2"><button type="button" className="btn btn-ghost" onClick={() => setTier(null)}>Cancel</button><button type="button" className="btn btn-primary" disabled={form.processing} onClick={() => form.put(route('admin.tiers.update', tier!.id), { preserveScroll: true, onSuccess: () => setTier(null) })}>Save tier</button></div>
            </Modal>
        </StaffLayout>
    );
}
