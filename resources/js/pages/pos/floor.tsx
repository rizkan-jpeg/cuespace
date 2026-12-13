import { Link, router, useForm, usePage } from '@inertiajs/react';
import { AlertTriangle, CalendarClock, Crown, LoaderCircle, Play, Receipt, Wrench } from 'lucide-react';
import { useEffect, useState } from 'react';
import { CustomerSearch, FoundCustomer } from '@/components/cue/customer-search';
import { FloorLegend, FloorPlan } from '@/components/cue/floor-plan';
import { playedSeconds, useNow } from '@/components/cue/hooks';
import { Modal, Money, PageHeader, Stat } from '@/components/cue/ui';
import StaffLayout from '@/layouts/staff-layout';
import { clock, minutes, rupiah, time } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { PoolTable, Reservation, SharedData } from '@/types';

type FloorTable = PoolTable & { rate: { label: string; hourly_rate: number; is_happy_hour: boolean }; next_booking: { code: string; starts_at: string } | null };
interface Props {
    tables: FloorTable[];
    arrivals: (Reservation & { can_check_in: boolean })[];
    awaiting_payment: { code: string; table: string; name: string; ended_at: string; table_amount: number }[];
    today: { revenue: number; sessions: number; invoices: number };
}

export default function Floor({ tables, arrivals, awaiting_payment, today }: Props) {
    const { shift } = usePage<SharedData>().props;
    const now = useNow();
    const [picked, setPicked] = useState<FloorTable | null>(null);
    const [member, setMember] = useState<FoundCustomer | null>(null);
    const form = useForm({ customer_id: null as number | null, guest_name: '', planned_minutes: 60 });

    // Keep the floor fresh without a websocket server: reload table state every 30s.
    useEffect(() => {
        const id = setInterval(() => router.reload({ only: ['tables', 'arrivals', 'awaiting_payment', 'today'] }), 30000);
        return () => clearInterval(id);
    }, []);

    const toneOf = (t: FloorTable) => {
        if (t.status === 'maintenance' || !t.is_active) return 'blocked' as const;
        if (!t.session) return t.next_booking && new Date(t.next_booking.starts_at).getTime() - now < 45 * 60000 ? ('soon' as const) : ('free' as const);
        if (t.session.status === 'paused') return 'paused' as const;
        return new Date(t.session.expected_end).getTime() < now ? ('overdue' as const) : ('busy' as const);
    };
    const live = tables.filter((t) => t.session).length;

    const onSelect = (ft: { code: string }) => {
        const t = tables.find((x) => x.code === ft.code)!;
        if (t.session) router.visit(route('pos.sessions.show', t.session.code));
        else setPicked(t);
    };

    return (
        <StaffLayout title="Floor" wide>
            <PageHeader eyebrow="Point of sale" title="Tonight's floor" actions={<Link href="/pos/counter" className="btn btn-outline">Counter sale</Link>} />
            {!shift && (
                <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-warn/40 bg-warn/10 px-4 py-3 text-[14px]">
                    <span className="flex items-center gap-2 text-warn"><AlertTriangle className="size-4" /> Open a shift before starting tables or taking payments.</span>
                    <Link href="/pos/shift" className="btn btn-gold btn-sm">Open shift</Link>
                </div>
            )}
            <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
                <Stat label="Tables in play" value={`${live} / ${tables.filter((t) => t.is_active).length}`} />
                <Stat label="Revenue today" value={rupiah(today.revenue)} />
                <Stat label="Sessions today" value={today.sessions} />
                <Stat label="Arrivals due" value={arrivals.length} />
            </div>

            <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
                <div className="space-y-6">
                    <section className="rounded-xl bg-night p-3 md:p-4">
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-1">
                            <p className="eyebrow-gold">Tap a table</p>
                            <FloorLegend items={[{ tone: 'free', label: 'Free' }, { tone: 'soon', label: 'Booked soon' }, { tone: 'busy', label: 'In play' }, { tone: 'paused', label: 'Paused' }, { tone: 'overdue', label: 'Over time' }, { tone: 'blocked', label: 'Out of service' }]} />
                        </div>
                        <FloorPlan tables={tables} toneOf={(t) => toneOf(tables.find((x) => x.code === t.code)!)} onSelect={onSelect}
                            caption={(ft) => { const t = tables.find((x) => x.code === ft.code)!; return t.session ? clock(playedSeconds(t.session, now)) : t.status === 'maintenance' ? 'maintenance' : t.next_booking ? `next ${time(t.next_booking.starts_at)}` : 'free'; }} />
                    </section>

                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
                        {tables.map((t) => {
                            const tone = toneOf(t);
                            return (
                                <button key={t.id} type="button" onClick={() => onSelect(t)} disabled={tone === 'blocked'}
                                    className={cn('rounded-lg border bg-white p-4 text-left transition-colors hover:border-brass disabled:opacity-60',
                                        tone === 'overdue' ? 'border-danger/60' : tone === 'paused' ? 'border-warn/60' : t.session ? 'border-felt/40' : 'border-line')}>
                                    <div className="flex items-center justify-between">
                                        <span className="font-display text-[19px]">{t.code} {t.type === 'vip' && <Crown className="inline size-3.5 text-brass" />}</span>
                                        <span className={cn('chip', tone === 'free' || tone === 'soon' ? 'bg-ok/12 text-ok' : tone === 'blocked' ? 'bg-stone/12 text-stone' : tone === 'overdue' ? 'bg-danger/10 text-danger' : tone === 'paused' ? 'bg-warn/12 text-warn' : 'bg-brass/15 text-brass-deep')}>
                                            {tone === 'blocked' ? <><Wrench className="size-3" /> off</> : tone === 'soon' ? 'booked soon' : tone === 'busy' ? 'in play' : tone}
                                        </span>
                                    </div>
                                    {t.session ? (
                                        <>
                                            <p className="tabular mt-2 font-mono text-[22px]">{clock(playedSeconds(t.session, now))}</p>
                                            <p className="truncate text-[13px] text-stone">{t.session.name}{t.session.reservation_code ? ' · booked' : ''} · until {time(t.session.expected_end)}</p>
                                        </>
                                    ) : (
                                        <>
                                            <p className="tabular mt-2 font-mono text-[15px]">{rupiah(t.rate.hourly_rate)}<span className="text-stone">/h</span></p>
                                            <p className="text-[13px] text-stone">{t.rate.label}{t.next_booking ? ` · next ${time(t.next_booking.starts_at)}` : ''}</p>
                                        </>
                                    )}
                                </button>
                            );
                        })}
                    </div>
                </div>

                <aside className="space-y-6">
                    <section className="panel">
                        <header className="flex items-center justify-between border-b border-line px-5 py-3.5"><h2 className="font-display text-[17px]">Arrivals</h2><CalendarClock className="size-4 text-brass" /></header>
                        {arrivals.length === 0 ? <p className="px-5 py-6 text-[14px] text-stone">No more bookings today.</p> : (
                            <ul className="divide-y divide-line">
                                {arrivals.map((r) => {
                                    const late = new Date(r.starts_at).getTime() < now;
                                    return (
                                        <li key={r.id} className="px-5 py-3">
                                            <div className="flex items-center justify-between gap-2">
                                                <p className="text-[14px] font-semibold">{r.customer?.name}</p>
                                                <span className={cn('tabular font-mono text-[13px]', late && 'text-danger')}>{time(r.starts_at)}</span>
                                            </div>
                                            <p className="text-[12.5px] text-stone">{r.table?.code} · {minutes(r.duration_minutes)} · {r.party_size} pax · {r.code}</p>
                                            <button type="button" disabled={!r.can_check_in || !shift} className="btn btn-primary btn-sm mt-2 w-full"
                                                onClick={() => router.post(route('pos.reservations.check-in', r.id))}>
                                                {r.can_check_in ? (late ? 'Check in (late)' : 'Check in') : `Check-in opens ${time(new Date(new Date(r.starts_at).getTime() - 30 * 60000).toISOString())}`}
                                            </button>
                                        </li>
                                    );
                                })}
                            </ul>
                        )}
                    </section>
                    {awaiting_payment.length > 0 && (
                        <section className="panel border-warn/50">
                            <header className="flex items-center justify-between border-b border-line px-5 py-3.5"><h2 className="font-display text-[17px]">Awaiting payment</h2><Receipt className="size-4 text-warn" /></header>
                            <ul className="divide-y divide-line">
                                {awaiting_payment.map((s) => (
                                    <li key={s.code}>
                                        <Link href={route('pos.sessions.show', s.code)} className="flex items-center justify-between px-5 py-3 hover:bg-paper">
                                            <span><span className="block text-[14px] font-semibold">{s.table} · {s.name}</span><span className="text-[12.5px] text-stone">ended {time(s.ended_at)}</span></span>
                                            <Money value={s.table_amount} />
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        </section>
                    )}
                </aside>
            </div>

            <Modal open={!!picked} onClose={() => { setPicked(null); setMember(null); form.reset(); }} title={picked ? `Start ${picked.name}` : ''}>
                {picked && (
                    <div className="space-y-4">
                        <p className="text-[14px] text-stone">{picked.rate.label} · {rupiah(picked.rate.hourly_rate)}/h{picked.next_booking ? ` · booked from ${time(picked.next_booking.starts_at)}` : ''}</p>
                        <div><span className="field-label">Member (optional)</span><CustomerSearch value={member} onChange={(c) => { setMember(c); form.setData('customer_id', c?.id ?? null); }} /></div>
                        {!member && (
                            <label className="block"><span className="field-label">Guest name</span>
                                <input className="input" value={form.data.guest_name} onChange={(e) => form.setData('guest_name', e.target.value)} placeholder="Walk-in" maxLength={60} />
                            </label>
                        )}
                        <div>
                            <span className="field-label">Planned time</span>
                            <div className="grid grid-cols-4 gap-2">
                                {[60, 90, 120, 180].map((m) => (
                                    <button key={m} type="button" onClick={() => form.setData('planned_minutes', m)} className={cn('rounded-md border py-2 text-[14px] font-semibold', form.data.planned_minutes === m ? 'border-felt bg-felt text-cream' : 'border-line bg-white')}>{minutes(m)}</button>
                                ))}
                            </div>
                            <p className="mt-1.5 text-[12.5px] text-stone">Billing follows the real clock; planned time only protects upcoming bookings.</p>
                        </div>
                        {Object.values(form.errors)[0] && <p className="rounded-md bg-danger/10 px-3 py-2 text-[13px] text-danger">{Object.values(form.errors)[0]}</p>}
                        <button type="button" className="btn btn-primary btn-lg w-full" disabled={form.processing || !shift} onClick={() => form.post(route('pos.sessions.start', picked.id))}>
                            {form.processing ? <LoaderCircle className="size-4 animate-spin" /> : <Play className="size-4" />} Start the clock
                        </button>
                    </div>
                )}
            </Modal>
        </StaffLayout>
    );
}
