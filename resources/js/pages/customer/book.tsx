import { router, useForm } from '@inertiajs/react';
import { Crown, LoaderCircle, Users } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { FloorLegend, FloorPlan } from '@/components/cue/floor-plan';
import { postJson } from '@/components/cue/hooks';
import { PageHeader, Panel } from '@/components/cue/ui';
import MemberLayout from '@/layouts/member-layout';
import { minutes, rupiah, time, todayInVenue, venueIso } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Bill, PoolTable } from '@/types';

interface Busy { from: string; to: string; kind: 'reserved' | 'in_play' }
interface Props {
    date: string;
    window_days: number;
    hours: { open: string; close: string };
    tables: PoolTable[];
    busy: Record<number, Busy[]>;
    rules: { min: number; max: number; step: number; lead: number };
    tier: { name: string; table_discount_percent: number } | null;
}
interface Quote { pricing: { minutes: number; amount: number; segments: { label: string; minutes: number; hourly_rate: number; amount: number; happy_hour: boolean }[] }; bill: Bill; available: boolean; reason?: string }

const addDays = (d: string, n: number) => { const x = new Date(`${d}T12:00:00+07:00`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const dayLabel = (d: string) => new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', timeZone: 'Asia/Jakarta' }).format(new Date(`${d}T12:00:00+07:00`));

export default function Book({ date, window_days, hours, tables, busy, rules, tier }: Props) {
    const today = todayInVenue();
    const days = Array.from({ length: window_days + 1 }, (_, i) => addDays(today, i));
    const openMs = new Date(hours.open).getTime();
    const closeMs = new Date(hours.close).getTime();
    const slots = useMemo(() => {
        const out: string[] = [];
        for (let t = openMs; t + rules.min * 60000 <= closeMs; t += rules.step * 60000) {
            if (t >= Date.now() + rules.lead * 60000) out.push(time(new Date(t).toISOString()));
        }
        return out;
    }, [openMs, closeMs, rules]);

    const { data, setData, post, processing, errors } = useForm({ pool_table_id: 0, starts_at: '', duration_minutes: 120, party_size: 2, notes: '' });
    const [slot, setSlot] = useState(slots[0] ?? '');
    const [quote, setQuote] = useState<Quote | null>(null);
    const [quoting, setQuoting] = useState(false);
    const table = tables.find((t) => t.id === data.pool_table_id);
    const startIso = slot ? venueIso(date, slot) : '';

    const overlaps = (t: PoolTable) => {
        if (!startIso) return false;
        const s = new Date(startIso).getTime();
        const e = s + data.duration_minutes * 60000;
        return (busy[t.id] ?? []).some((b) => new Date(b.from).getTime() < e && s < new Date(b.to).getTime());
    };

    useEffect(() => { setSlot((cur) => (slots.includes(cur) ? cur : slots[0] ?? '')); }, [slots]);
    useEffect(() => {
        if (!table || !startIso) { setQuote(null); return; }
        setData('starts_at', startIso);
        let live = true;
        setQuoting(true);
        postJson<Quote>(route('book.quote'), { pool_table_id: table.id, starts_at: startIso, duration_minutes: data.duration_minutes })
            .then((q) => live && setQuote(q))
            .catch((e) => live && setQuote({ available: false, reason: Object.values(e.errors ?? {})[0] as string ?? e.message } as Quote))
            .finally(() => live && setQuoting(false));
        return () => { live = false; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [table?.id, startIso, data.duration_minutes]);

    const durations = [];
    for (let m = rules.min; m <= rules.max; m += 30) durations.push(m);

    return (
        <MemberLayout title="Book a table">
            <PageHeader eyebrow="Reserve" title="Book a table" description={`Choose a day, a start time and a table. Your ${tier?.name ?? ''} membership lets you book ${window_days} days ahead${tier?.table_discount_percent ? ` with ${tier.table_discount_percent}% off table time` : ''}.`} />

            <div className="mb-6 flex gap-2 overflow-x-auto pb-1">
                {days.map((d) => (
                    <button key={d} type="button" onClick={() => router.get(route('book'), { date: d }, { preserveScroll: true, preserveState: false })}
                        className={cn('min-w-[68px] rounded-lg border px-3 py-2 text-center transition-colors', d === date ? 'border-felt bg-felt text-cream' : 'border-line bg-white hover:border-brass')}>
                        <span className="block text-[11px] tracking-[0.14em] uppercase opacity-70">{d === today ? 'Today' : dayLabel(d).split(' ')[0]}</span>
                        <span className="font-display text-[20px]">{dayLabel(d).split(' ')[1]}</span>
                    </button>
                ))}
            </div>

            <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
                <div className="space-y-6">
                    <Panel title="When">
                        {slots.length === 0 ? <p className="text-[14px] text-stone">No more start times today. Pick another day above.</p> : (
                            <div className="grid gap-4 sm:grid-cols-3">
                                <label className="block"><span className="field-label">Start</span>
                                    <select className="input" value={slot} onChange={(e) => setSlot(e.target.value)}>{slots.map((s) => <option key={s}>{s}</option>)}</select>
                                </label>
                                <label className="block"><span className="field-label">Duration</span>
                                    <select className="input" value={data.duration_minutes} onChange={(e) => setData('duration_minutes', Number(e.target.value))}>{durations.map((m) => <option key={m} value={m}>{minutes(m)}</option>)}</select>
                                </label>
                                <label className="block"><span className="field-label">Players</span>
                                    <select className="input" value={data.party_size} onChange={(e) => setData('party_size', Number(e.target.value))}>{[1, 2, 3, 4, 5, 6, 7, 8].map((n) => <option key={n}>{n}</option>)}</select>
                                </label>
                            </div>
                        )}
                    </Panel>

                    <section className="rounded-xl bg-night p-3 md:p-4">
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-1">
                            <p className="eyebrow-gold">Pick a table</p>
                            <FloorLegend items={[{ tone: 'free', label: 'Free for this slot' }, { tone: 'blocked', label: 'Taken' }, { tone: 'selected', label: 'Your pick' }]} />
                        </div>
                        <FloorPlan tables={tables} selected={table?.code}
                            toneOf={(t) => { const full = tables.find((x) => x.code === t.code)!; return full.status === 'maintenance' || !full.is_active || overlaps(full) ? 'blocked' : 'free'; }}
                            caption={(t) => { const full = tables.find((x) => x.code === t.code)!; return full.status === 'maintenance' ? 'maintenance' : overlaps(full) ? 'taken' : t.type === 'vip' ? 'VIP room' : 'free'; }}
                            onSelect={(t) => setData('pool_table_id', tables.find((x) => x.code === t.code)!.id)} />
                    </section>

                    <Panel title="Day at a glance" padded={false}>
                        <div className="overflow-x-auto p-5">
                            <div className="min-w-[640px]">
                                <div className="relative mb-2 ml-20 h-4 text-[10.5px] text-stone">
                                    {Array.from({ length: (closeMs - openMs) / 3600000 + 1 }, (_, i) => (
                                        <span key={i} className="absolute -translate-x-1/2" style={{ left: `${(i * 3600000 / (closeMs - openMs)) * 100}%` }}>{String((new Date(hours.open).getUTCHours() + 7 + i) % 24).padStart(2, '0')}</span>
                                    ))}
                                </div>
                                {tables.map((t) => (
                                    <div key={t.id} className="flex items-center gap-2 py-1">
                                        <span className={cn('w-[72px] shrink-0 text-[12.5px] font-semibold', t.id === data.pool_table_id && 'text-felt')}>{t.code} {t.type === 'vip' && <Crown className="inline size-3 text-brass" />}</span>
                                        <div className="relative h-6 flex-1 rounded bg-cream">
                                            {(busy[t.id] ?? []).map((b, i) => {
                                                const l = Math.max(0, (new Date(b.from).getTime() - openMs) / (closeMs - openMs));
                                                const r = Math.min(1, (new Date(b.to).getTime() - openMs) / (closeMs - openMs));
                                                return <span key={i} title={`${b.kind === 'in_play' ? 'In play' : 'Reserved'} ${time(b.from)}–${time(b.to)}`} className={cn('absolute inset-y-0 rounded', b.kind === 'in_play' ? 'bg-brass/70' : 'bg-ink/70')} style={{ left: `${l * 100}%`, width: `${(r - l) * 100}%` }} />;
                                            })}
                                            {startIso && t.id === data.pool_table_id && (
                                                <span className="absolute inset-y-0 rounded border-2 border-felt bg-felt/25" style={{ left: `${((new Date(startIso).getTime() - openMs) / (closeMs - openMs)) * 100}%`, width: `${(data.duration_minutes * 60000 / (closeMs - openMs)) * 100}%` }} />
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </Panel>
                </div>

                <aside className="lg:sticky lg:top-6 lg:self-start">
                    <section className="overflow-hidden rounded-xl border border-line bg-white">
                        <div className="bg-night px-5 py-4 text-cream">
                            <p className="eyebrow-gold">Your booking</p>
                            <p className="mt-1 font-display text-[22px]">{table ? table.name : 'Choose a table'}</p>
                            <p className="text-[13.5px] text-cream/65">{dayLabel(date)} · {slot || '—'} · {minutes(data.duration_minutes)}</p>
                        </div>
                        <div className="space-y-4 p-5">
                            {!table && <p className="text-[14px] text-stone">Tap a free table on the floor plan to see the price.</p>}
                            {table && quoting && <p className="flex items-center gap-2 text-[14px] text-stone"><LoaderCircle className="size-4 animate-spin" /> Pricing…</p>}
                            {table && quote && !quoting && (
                                <>
                                    {quote.available === false && <p className="rounded-md bg-danger/10 px-3 py-2 text-[13.5px] text-danger">{quote.reason}</p>}
                                    {quote.pricing && (
                                        <div className="space-y-1.5 text-[13.5px]">
                                            {quote.pricing.segments.map((s, i) => (
                                                <div key={i} className="flex justify-between gap-3">
                                                    <span className="text-stone">{s.label} · {minutes(s.minutes)} @ {rupiah(s.hourly_rate)}/h</span>
                                                    <span className="tabular font-mono">{rupiah(s.amount)}</span>
                                                </div>
                                            ))}
                                            {quote.bill.member_discount > 0 && <div className="flex justify-between text-ok"><span>Member discount</span><span className="tabular font-mono">−{rupiah(quote.bill.member_discount)}</span></div>}
                                            <div className="flex justify-between"><span className="text-stone">PB1 10% (simulated)</span><span className="tabular font-mono">{rupiah(quote.bill.tax_amount)}</span></div>
                                            <div className="flex items-baseline justify-between border-t border-line pt-3">
                                                <span className="font-semibold">Deposit today</span>
                                                <span className="tabular font-mono text-[24px] font-semibold">{rupiah(quote.bill.total)}</span>
                                            </div>
                                            <p className="text-[12px] text-stone">The deposit covers your booked time. Overtime, food and drinks are settled at the counter. Free cancellation until 2 hours before.</p>
                                        </div>
                                    )}
                                </>
                            )}
                            <label className="block"><span className="field-label">Note for the venue (optional)</span>
                                <input className="input" maxLength={200} value={data.notes} onChange={(e) => setData('notes', e.target.value)} placeholder="Birthday, left-handed cue…" />
                            </label>
                            {Object.values(errors)[0] && <p className="text-[13px] text-danger">{Object.values(errors)[0]}</p>}
                            <button type="button" className="btn btn-primary btn-lg w-full" disabled={!table || !quote?.available || processing}
                                onClick={() => post(route('bookings.store'))}>
                                {processing && <LoaderCircle className="size-4 animate-spin" />} Hold this table
                            </button>
                            <p className="flex items-center justify-center gap-1.5 text-[12px] text-stone"><Users className="size-3.5" /> Held for 15 minutes while you pay.</p>
                        </div>
                    </section>
                </aside>
            </div>
        </MemberLayout>
    );
}
