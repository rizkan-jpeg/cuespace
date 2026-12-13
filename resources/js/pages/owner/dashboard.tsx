import { Link } from '@inertiajs/react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { RangePicker } from '@/components/cue/range-picker';
import { StaffTable, type StaffRow } from '@/components/cue/staff-table';
import { useReducedMotion } from '@/components/cue/hooks';
import { Money, PageHeader, Panel, Stat } from '@/components/cue/ui';
import StaffLayout from '@/layouts/staff-layout';
import { dateShort, minutes, pct, rupiah, rupiahShort } from '@/lib/format';

type Kpi = { value: number; previous: number; change: number | null };
interface Data {
    kpis: Record<'revenue' | 'table_revenue' | 'fnb_revenue' | 'sessions' | 'avg_session_minutes' | 'occupancy' | 'avg_ticket' | 'new_members', Kpi>;
    revenue_series: { date: string; table: number; fnb: number; other: number; total: number }[];
    occupancy_series: { date: string; occupancy: number }[];
    heatmap: { day: number; hour: number; minutes: number }[];
    top_products: { name: string; category: string; quantity: number; revenue: number; margin: number }[];
    by_table: { code: string; type: string; sessions: number; revenue: number; occupancy: number }[];
    staff: StaffRow[];
    reservations: { total: number; by_status: Record<string, number>; cancellation_rate: number; no_show_rate: number };
    payment_mix: { method: string; label: string; total: number }[];
}
interface Props { range: { preset: string; from: string; to: string; previous_from: string; previous_to: string }; data: Data; live: { tables: number; occupied: number } }

const axis = { fontSize: 11, fill: '#6d6a60' };
const tip = { borderRadius: 8, border: '1px solid #e2d9c7', fontSize: 13 };
const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const mixColors = ['#123b2a', '#b08d57', '#6b2737', '#3a443e'];

export default function OwnerDashboard({ range, data, live }: Props) {
    const animate = !useReducedMotion();
    const k = data.kpis;
    const maxHeat = Math.max(1, ...data.heatmap.map((c) => c.minutes));
    const hours = [...new Set(data.heatmap.map((c) => c.hour))];
    const peak = data.heatmap.reduce((a, b) => (b.minutes > a.minutes ? b : a), data.heatmap[0]);
    const mixTotal = data.payment_mix.reduce((s, m) => s + m.total, 0);
    const maxProduct = Math.max(1, ...data.top_products.map((p) => p.revenue));

    return (
        <StaffLayout title="Executive overview" wide>
            <PageHeader eyebrow={`${dateShort(range.from)} – ${dateShort(range.to)} · vs ${dateShort(range.previous_from)} – ${dateShort(range.previous_to)}`} title="Executive overview"
                description={`Right now ${live.occupied} of ${live.tables} tables are in play. Every figure is computed from paid invoices and ended sessions.`}
                actions={<Link href="/owner/reports" className="btn btn-outline">Reports & exports</Link>} />
            <div className="mb-6"><RangePicker path="/owner" range={range} /></div>

            <div className="mb-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
                <Stat tone="dark" label="Revenue" value={rupiah(k.revenue.value)} change={k.revenue.change} hint={`prev ${rupiahShort(k.revenue.previous)}`} />
                <Stat label="Table revenue" value={rupiah(k.table_revenue.value)} change={k.table_revenue.change} />
                <Stat label="F&B revenue" value={rupiah(k.fnb_revenue.value)} change={k.fnb_revenue.change} />
                <Stat label="Occupancy" value={pct(k.occupancy.value)} change={k.occupancy.change} hint="of open table-hours" />
            </div>
            <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
                <Stat label="Sessions" value={k.sessions.value.toLocaleString('id-ID')} change={k.sessions.change} />
                <Stat label="Avg. session" value={minutes(k.avg_session_minutes.value)} change={k.avg_session_minutes.change} />
                <Stat label="Avg. ticket" value={rupiah(k.avg_ticket.value)} change={k.avg_ticket.change} />
                <Stat label="New members" value={k.new_members.value} change={k.new_members.change} />
            </div>

            <div className="mb-6 grid gap-6 xl:grid-cols-[1.6fr_1fr]">
                <Panel title="Revenue by day">
                    <div className="h-[280px]">
                        <ResponsiveContainer>
                            <AreaChart data={data.revenue_series} margin={{ left: 0, right: 8, top: 8 }}>
                                <CartesianGrid vertical={false} stroke="#e2d9c7" />
                                <XAxis dataKey="date" tick={axis} tickLine={false} axisLine={false} tickFormatter={(d) => dateShort(d).split(' ').slice(1).join(' ')} minTickGap={24} />
                                <YAxis tick={axis} tickLine={false} axisLine={false} tickFormatter={rupiahShort} width={72} />
                                <Tooltip contentStyle={tip} labelFormatter={(d) => dateShort(String(d))} formatter={(v, n) => [rupiah(Number(v)), n === 'table' ? 'Tables' : n === 'fnb' ? 'Food & drink' : 'Other']} />
                                <Area isAnimationActive={animate} type="monotone" dataKey="table" stackId="1" stroke="#123b2a" fill="#123b2a" fillOpacity={0.85} />
                                <Area isAnimationActive={animate} type="monotone" dataKey="fnb" stackId="1" stroke="#b08d57" fill="#b08d57" fillOpacity={0.8} />
                                <Area isAnimationActive={animate} type="monotone" dataKey="other" stackId="1" stroke="#6b2737" fill="#6b2737" fillOpacity={0.7} />
                            </AreaChart>
                        </ResponsiveContainer>
                    </div>
                    <div className="mt-2 flex gap-4 text-[12.5px] text-stone">
                        {[['#123b2a', 'Tables'], ['#b08d57', 'Food & drink'], ['#6b2737', 'Tournament entries & forfeited deposits']].map(([c, l]) => <span key={l} className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm" style={{ background: c }} />{l}</span>)}
                    </div>
                </Panel>
                <Panel title="Occupancy by day">
                    <div className="h-[280px]">
                        <ResponsiveContainer>
                            <LineChart data={data.occupancy_series} margin={{ left: -16, right: 8, top: 8 }}>
                                <CartesianGrid vertical={false} stroke="#e2d9c7" />
                                <XAxis dataKey="date" tick={axis} tickLine={false} axisLine={false} tickFormatter={(d) => dateShort(d).split(' ').slice(1).join(' ')} minTickGap={24} />
                                <YAxis tick={axis} tickLine={false} axisLine={false} unit="%" domain={[0, 100]} />
                                <Tooltip contentStyle={tip} labelFormatter={(d) => dateShort(String(d))} formatter={(v) => [`${v}%`, 'Occupancy']} />
                                <Line isAnimationActive={animate} type="monotone" dataKey="occupancy" stroke="#123b2a" strokeWidth={2} dot={false} />
                            </LineChart>
                        </ResponsiveContainer>
                    </div>
                </Panel>
            </div>

            <div className="mb-6 grid gap-6 xl:grid-cols-[1.6fr_1fr]">
                <Panel title="Peak hours" action={peak && peak.minutes > 0 && <span className="text-[12.5px] text-stone">Busiest: {days[peak.day - 1]} {String(peak.hour).padStart(2, '0')}:00</span>}>
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[640px] border-separate border-spacing-[3px] text-[11px]">
                            <thead><tr><th className="w-10" />{hours.map((h) => <th key={h} className="font-normal text-stone">{String(h).padStart(2, '0')}</th>)}</tr></thead>
                            <tbody>
                                {days.map((d, i) => (
                                    <tr key={d}>
                                        <td className="pr-2 font-semibold text-ink-soft">{d}</td>
                                        {hours.map((h) => {
                                            const c = data.heatmap.find((x) => x.day === i + 1 && x.hour === h);
                                            const t = (c?.minutes ?? 0) / maxHeat;
                                            return <td key={h} title={`${d} ${h}:00 · ${Math.round((c?.minutes ?? 0) / 60)} table-hours`} className="h-7 rounded" style={{ background: t ? `rgba(18,59,42,${0.08 + t * 0.92})` : '#f3ede1' }} />;
                                        })}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    <p className="mt-2 text-[12.5px] text-stone">Played table-minutes per hour slot, pauses excluded.</p>
                </Panel>
                <Panel title="Payment mix">
                    <div className="mb-4 flex h-3 overflow-hidden rounded-full">
                        {data.payment_mix.map((m, i) => <span key={m.method} style={{ width: `${(m.total / (mixTotal || 1)) * 100}%`, background: mixColors[i % 4] }} />)}
                    </div>
                    <ul className="space-y-2 text-[14px]">
                        {data.payment_mix.map((m, i) => (
                            <li key={m.method} className="flex items-center justify-between">
                                <span className="inline-flex items-center gap-2"><span className="size-2.5 rounded-sm" style={{ background: mixColors[i % 4] }} />{m.label}</span>
                                <span><Money value={m.total} /> <span className="tabular ml-1 text-[12px] text-stone">{pct((m.total / (mixTotal || 1)) * 100, 0)}</span></span>
                            </li>
                        ))}
                    </ul>
                    <div className="mt-5 grid grid-cols-3 gap-2 border-t border-line pt-4 text-center">
                        <div><p className="tabular font-mono text-[18px]">{data.reservations.total}</p><p className="text-[11.5px] text-stone">bookings</p></div>
                        <div><p className="tabular font-mono text-[18px]">{pct(data.reservations.cancellation_rate)}</p><p className="text-[11.5px] text-stone">cancelled</p></div>
                        <div><p className="tabular font-mono text-[18px]">{pct(data.reservations.no_show_rate)}</p><p className="text-[11.5px] text-stone">no-shows</p></div>
                    </div>
                </Panel>
            </div>

            <div className="mb-6 grid gap-6 xl:grid-cols-2">
                <Panel title="Top products" padded={false}>
                    {data.top_products.length === 0 ? <p className="px-5 py-6 text-[14px] text-stone">No product sales in this range.</p> : (
                        <table className="table-clean">
                            <thead><tr><th>Product</th><th className="text-right">Qty</th><th>Revenue</th><th className="text-right">Margin</th></tr></thead>
                            <tbody>
                                {data.top_products.map((p) => (
                                    <tr key={p.name}>
                                        <td><span className="font-semibold">{p.name}</span><span className="block text-[12px] text-stone">{p.category}</span></td>
                                        <td className="tabular text-right font-mono">{p.quantity}</td>
                                        <td className="w-[38%]"><div className="flex items-center gap-2"><div className="h-2 rounded-full bg-brass" style={{ width: `${(p.revenue / maxProduct) * 100}%` }} /><span className="tabular font-mono text-[12.5px] whitespace-nowrap">{rupiahShort(p.revenue)}</span></div></td>
                                        <td className="tabular text-right font-mono text-ok">{rupiahShort(p.margin)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </Panel>
                <Panel title="Revenue by table">
                    <div className="h-[300px]">
                        <ResponsiveContainer>
                            <BarChart data={data.by_table} layout="vertical" margin={{ left: 0, right: 16 }}>
                                <CartesianGrid horizontal={false} stroke="#e2d9c7" />
                                <XAxis type="number" tick={axis} tickLine={false} axisLine={false} tickFormatter={rupiahShort} />
                                <YAxis type="category" dataKey="code" tick={axis} tickLine={false} axisLine={false} width={40} />
                                <Tooltip contentStyle={tip} cursor={{ fill: '#f3ede1' }} formatter={(v, n, p) => [`${rupiah(Number(v))} · ${p.payload.occupancy}% occupied · ${p.payload.sessions} sessions`, 'Revenue']} />
                                <Bar isAnimationActive={animate} dataKey="revenue" radius={[0, 4, 4, 0]} fill="#123b2a" />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </Panel>
            </div>

            <Panel title="Staff performance" action={<Link href={`/owner/staff?preset=${range.preset}&from=${range.from}&to=${range.to}`} className="text-[13px] font-semibold text-felt hover:underline">Details</Link>} padded={false}>
                <StaffTable rows={data.staff} />
            </Panel>
        </StaffLayout>
    );
}
