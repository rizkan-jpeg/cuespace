import { Link } from '@inertiajs/react';
import { AlertTriangle, Trophy } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useReducedMotion } from '@/components/cue/hooks';
import { Badge, Empty, PageHeader, Panel, Stat, StatusBadge } from '@/components/cue/ui';
import StaffLayout from '@/layouts/staff-layout';
import { label, relative, rupiah, time } from '@/lib/format';
import type { Product, Reservation, TournamentCard } from '@/types';

interface Props {
    stats: { tables_live: number; tables_total: number; maintenance: number; bookings_today: number; revenue_today: number; low_stock: number };
    bookings: Reservation[];
    booking_load: { hour: string; tables: number }[];
    low_stock: Product[];
    tournaments: TournamentCard[];
    activity: { id: number; action: string; user: string | null; at: string; properties: Record<string, unknown> | null }[];
}

export default function AdminDashboard({ stats, bookings, booking_load, low_stock, tournaments, activity }: Props) {
    const animate = !useReducedMotion();
    return (
        <StaffLayout title="Operations">
            <PageHeader eyebrow="Venue" title="Operations today" description="Bookings, stock and activity at a glance for the manager on duty." />
            <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-5">
                <Stat label="Tables in play" value={`${stats.tables_live}/${stats.tables_total}`} hint={stats.maintenance ? `${stats.maintenance} in maintenance` : 'all in service'} />
                <Stat label="Bookings today" value={stats.bookings_today} />
                <Stat label="Revenue today" value={rupiah(stats.revenue_today)} hint="paid invoices" />
                <Stat label="Low-stock items" value={stats.low_stock} hint={stats.low_stock ? 'reorder soon' : 'all good'} />
                <Stat label="Open tournaments" value={tournaments.length} />
            </div>
            <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
                <div className="space-y-6">
                    <Panel title="Booked tables by hour">
                        <div className="h-[220px]">
                            <ResponsiveContainer>
                                <BarChart data={booking_load} margin={{ left: -20, right: 8, top: 8 }}>
                                    <CartesianGrid vertical={false} stroke="#e2d9c7" />
                                    <XAxis dataKey="hour" tick={{ fontSize: 11, fill: '#6d6a60' }} tickLine={false} axisLine={false} interval={1} />
                                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#6d6a60' }} tickLine={false} axisLine={false} domain={[0, stats.tables_total]} />
                                    <Tooltip cursor={{ fill: '#f3ede1' }} contentStyle={{ borderRadius: 8, border: '1px solid #e2d9c7', fontSize: 13 }} formatter={(v) => [`${v} tables`, 'Booked']} />
                                    <Bar isAnimationActive={animate} dataKey="tables" fill="#123b2a" radius={[4, 4, 0, 0]} />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </Panel>
                    <Panel title="Today's bookings" action={<Link href="/admin/reservations" className="text-[13px] font-semibold text-felt hover:underline">All reservations</Link>} padded={false}>
                        {bookings.length === 0 ? <Empty title="No bookings today" /> : (
                            <div className="overflow-x-auto">
                                <table className="table-clean">
                                    <thead><tr><th>Time</th><th>Guest</th><th>Table</th><th>Status</th></tr></thead>
                                    <tbody>
                                        {bookings.map((r) => (
                                            <tr key={r.id}>
                                                <td className="tabular font-mono text-[13px]">{time(r.starts_at)}–{time(r.ends_at)}</td>
                                                <td>{r.customer?.name}<span className="ml-2 font-mono text-[12px] text-stone">{r.code}</span></td>
                                                <td>{r.table?.code}</td>
                                                <td><StatusBadge status={r.status} /></td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </Panel>
                </div>
                <div className="space-y-6">
                    <Panel title="Low stock" action={<Link href="/admin/inventory" className="text-[13px] font-semibold text-felt hover:underline">Inventory</Link>} padded={false}>
                        {low_stock.length === 0 ? <p className="px-5 py-6 text-[14px] text-stone">Every product is above its reorder point.</p> : (
                            <ul className="divide-y divide-line">
                                {low_stock.map((p) => (
                                    <li key={p.id} className="flex items-center justify-between px-5 py-3">
                                        <span><span className="block text-[14px] font-semibold">{p.name}</span><span className="text-[12px] text-stone">reorder at {p.low_stock_threshold}</span></span>
                                        <Badge tone={p.stock === 0 ? 'red' : 'amber'}><AlertTriangle className="size-3" /> {p.stock} left</Badge>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </Panel>
                    <Panel title="Tournaments" padded={false}>
                        {tournaments.length === 0 ? <p className="px-5 py-6 text-[14px] text-stone">None running.</p> : (
                            <ul className="divide-y divide-line">
                                {tournaments.map((t) => (
                                    <li key={t.id}>
                                        <Link href={`/admin/tournaments/${t.slug}`} className="flex items-center justify-between px-5 py-3 hover:bg-paper">
                                            <span className="flex items-center gap-2 text-[14px] font-semibold"><Trophy className="size-4 text-brass" />{t.name}</span>
                                            <StatusBadge status={t.status} />
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </Panel>
                    <Panel title="Recent activity" action={<Link href="/admin/audit-logs" className="text-[13px] font-semibold text-felt hover:underline">Audit log</Link>} padded={false}>
                        <ul className="divide-y divide-line">
                            {activity.map((a) => (
                                <li key={a.id} className="px-5 py-2.5 text-[13.5px]">
                                    <span className="font-semibold">{a.user ?? 'System'}</span> <span className="text-stone">· {label(a.action.replace('.', ' '))}</span>
                                    <span className="block text-[12px] text-stone">{relative(a.at)}</span>
                                </li>
                            ))}
                        </ul>
                    </Panel>
                </div>
            </div>
        </StaffLayout>
    );
}
