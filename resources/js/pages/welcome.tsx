import { Link } from '@inertiajs/react';
import { ArrowRight, CalendarCheck, Coffee, Crown, Timer, Trophy } from 'lucide-react';
import { FloorLegend, FloorPlan } from '@/components/cue/floor-plan';
import { TierMark } from '@/components/cue/ui';
import PublicLayout from '@/layouts/public-layout';
import { dateShort, rupiah } from '@/lib/format';
import type { TournamentCard } from '@/types';

interface Props {
    tables: { code: string; name: string; type: string; x: number; y: number; rotation: number; status: string }[];
    rates: { table_type: string; label: string; hourly_rate: number; days: number[]; starts_at: string; ends_at: string; is_happy_hour: boolean }[];
    tiers: { name: string; slug: string; min_points: number; color: string; perks: string[] | null; table_discount_percent: number }[];
    tournaments: TournamentCard[];
}

const dayNames = ['', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const days = (d: number[]) => (d.length === 7 ? 'Every day' : d.length > 2 && d.every((v, i) => i === 0 || v === d[i - 1] + 1) ? `${dayNames[d[0]]}–${dayNames[d[d.length - 1]]}` : d.map((x) => dayNames[x]).join(', '));
const hours = (a: string, b: string) => (a === b ? 'All day' : `${a.slice(0, 5)}–${b.slice(0, 5) === '00:00' ? '24:00' : b.slice(0, 5)}`);

export default function Welcome({ tables, rates, tiers, tournaments }: Props) {
    const free = tables.filter((t) => t.status === 'available').length;
    return (
        <PublicLayout overlay>
            {/* Hero */}
            <section className="felt-texture relative overflow-hidden">
                <div className="absolute inset-0 bg-gradient-to-b from-night/70 via-transparent to-night" />
                <div className="relative mx-auto grid max-w-[1240px] items-center gap-12 px-5 pt-32 pb-20 md:px-8 lg:grid-cols-[1.05fr_1fr] lg:pt-40 lg:pb-28">
                    <div>
                        <p className="eyebrow-gold mb-5">Est. 2026 · Jakarta · Members & guests</p>
                        <h1 className="font-display text-[48px] leading-[1.02] font-medium text-cream md:text-[68px]">
                            Ten tables.<br />
                            <span className="text-brass-light italic">One quiet obsession.</span>
                        </h1>
                        <p className="mt-6 max-w-[520px] text-[17px] leading-relaxed text-cream/75">
                            Tournament-grade cloth, three private VIP rooms and a bar that knows your order. Reserve a table in under a minute, play by the minute, and let your points do the rest.
                        </p>
                        <div className="mt-9 flex flex-wrap items-center gap-3">
                            <Link href={route('register')} className="btn btn-gold btn-lg">Book a table <ArrowRight className="size-4" /></Link>
                            <a href="#floor" className="btn btn-lg btn-dark-outline">See tonight's floor</a>
                        </div>
                        <dl className="mt-12 grid max-w-[520px] grid-cols-3 gap-6 border-t border-white/10 pt-6">
                            <div><dt className="eyebrow text-cream/50">Tables</dt><dd className="mt-1 font-display text-[28px]">{tables.length}</dd></div>
                            <div><dt className="eyebrow text-cream/50">Free right now</dt><dd className="mt-1 font-display text-[28px] text-brass-light">{free}</dd></div>
                            <div><dt className="eyebrow text-cream/50">From</dt><dd className="mt-1 font-display text-[28px]">{rupiah(Math.min(...rates.map((r) => r.hourly_rate)))}<span className="text-[14px] text-cream/50">/h</span></dd></div>
                        </dl>
                    </div>
                    <div id="floor" className="scroll-mt-24 rounded-2xl border border-white/10 bg-night/60 p-3 shadow-2xl md:p-4">
                        <div className="mb-3 flex items-center justify-between px-1">
                            <p className="eyebrow-gold">Live floor</p>
                            <span className="inline-flex items-center gap-1.5 text-[12px] text-cream/60"><span className="size-1.5 rounded-full bg-[#7fd1a1] animate-pulse-soft" /> Updated on load</span>
                        </div>
                        <FloorPlan tables={tables} interactive={false}
                            toneOf={(t) => { const s = tables.find((x) => x.code === t.code)?.status; return s === 'occupied' ? 'busy' : s === 'maintenance' ? 'blocked' : 'free'; }}
                            caption={(t) => { const s = tables.find((x) => x.code === t.code)?.status; return s === 'occupied' ? 'in play' : s === 'maintenance' ? 'resting' : 'open'; }} />
                        <div className="mt-3 px-1"><FloorLegend items={[{ tone: 'free', label: 'Open' }, { tone: 'busy', label: 'In play' }, { tone: 'blocked', label: 'Maintenance' }]} /></div>
                    </div>
                </div>
            </section>

            {/* Pillars */}
            <section className="bg-cream text-ink">
                <div className="mx-auto grid max-w-[1240px] gap-px bg-line px-0 md:grid-cols-4">
                    {[
                        { icon: CalendarCheck, title: 'Reserve in seconds', body: 'Pick a table on the floor plan, choose a time, pay a deposit. Free cancellation up to two hours before.' },
                        { icon: Timer, title: 'Pay for what you play', body: 'Billed per minute against the rate in force, with pauses taken off. Happy hour applies automatically.' },
                        { icon: Coffee, title: 'Order from the table', body: 'Pre-order with your booking or send orders from your phone. Everything lands on one bill.' },
                        { icon: Trophy, title: 'Play for something', body: 'Monthly brackets and a weekday league, with live draws and standings on this site.' },
                    ].map((p) => (
                        <div key={p.title} className="bg-cream p-8">
                            <p.icon className="size-6 text-brass-deep" strokeWidth={1.6} />
                            <h3 className="mt-4 font-display text-[20px]">{p.title}</h3>
                            <p className="mt-2 text-[14.5px] leading-relaxed text-ink-soft">{p.body}</p>
                        </div>
                    ))}
                </div>
            </section>

            {/* Rates */}
            <section id="rates" className="scroll-mt-20 bg-paper text-ink">
                <div className="mx-auto max-w-[1240px] px-5 py-20 md:px-8">
                    <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
                        <div>
                            <p className="eyebrow-gold mb-3">The tariff</p>
                            <h2 className="font-display text-[40px] leading-tight">Honest rates,<br />billed by the minute.</h2>
                            <p className="mt-4 max-w-md text-[15px] leading-relaxed text-ink-soft">
                                Minimum 30 minutes. Totals include 10% PB1 and round up to the nearest Rp500. Members take up to 15% off table time.
                            </p>
                        </div>
                        <div className="grid gap-5 sm:grid-cols-2">
                            {(['regular', 'vip'] as const).map((type) => (
                                <div key={type} className={type === 'vip' ? 'rounded-xl bg-night p-6 text-cream' : 'rounded-xl border border-line bg-white p-6'}>
                                    <div className="flex items-center justify-between">
                                        <h3 className="font-display text-[24px]">{type === 'vip' ? 'VIP rooms' : 'Main hall'}</h3>
                                        {type === 'vip' && <Crown className="size-5 text-brass" />}
                                    </div>
                                    <p className={type === 'vip' ? 'mt-1 text-[13.5px] text-cream/60' : 'mt-1 text-[13.5px] text-stone'}>
                                        {type === 'vip' ? 'Private room, 9-ft table, lounge seating for 8' : '9-ft tables, Simonis-style cloth, shared hall'}
                                    </p>
                                    <ul className="mt-5 space-y-3">
                                        {rates.filter((r) => r.table_type === type).map((r) => (
                                            <li key={r.label} className="flex items-baseline justify-between gap-3 border-b border-current/10 pb-3 last:border-0 last:pb-0">
                                                <span>
                                                    <span className="block text-[14.5px] font-semibold">{r.label}{r.is_happy_hour && <span className="ml-2 chip bg-brass/20 text-brass">Happy hour</span>}</span>
                                                    <span className={type === 'vip' ? 'text-[12.5px] text-cream/55' : 'text-[12.5px] text-stone'}>{days(r.days)} · {hours(r.starts_at, r.ends_at)}</span>
                                                </span>
                                                <span className="tabular font-mono text-[15px] whitespace-nowrap">{rupiah(r.hourly_rate)}<span className="opacity-50">/h</span></span>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </section>

            {/* Membership */}
            <section id="membership" className="scroll-mt-20 bg-felt-deep">
                <div className="mx-auto max-w-[1240px] px-5 py-20 md:px-8">
                    <div className="flex flex-wrap items-end justify-between gap-6">
                        <div>
                            <p className="eyebrow-gold mb-3">Membership</p>
                            <h2 className="font-display text-[40px] leading-tight text-cream">Free to join. Better every visit.</h2>
                        </div>
                        <p className="max-w-md text-[15px] text-cream/70">One point for every Rp20.000 you spend. Tiers are based on lifetime points, so you never drop back down.</p>
                    </div>
                    <div className="mt-10 grid gap-4 md:grid-cols-4">
                        {tiers.map((t) => (
                            <div key={t.slug} className={t.slug === 'black' ? 'rounded-xl border border-brass/50 bg-night p-6' : 'rounded-xl border border-white/10 bg-night/40 p-6'}>
                                <TierMark tier={t} className={t.slug === 'black' ? '' : 'border-cream/30 text-cream/80'} />
                                <p className="mt-4 font-display text-[30px] text-cream">{t.table_discount_percent}%<span className="ml-1 text-[14px] text-cream/50">off tables</span></p>
                                <p className="text-[12.5px] text-cream/50">{t.min_points === 0 ? 'On sign-up' : `From ${t.min_points.toLocaleString('id-ID')} lifetime points`}</p>
                                <ul className="mt-4 space-y-1.5 text-[13.5px] text-cream/75">
                                    {(t.perks ?? []).map((p) => <li key={p} className="flex gap-2"><span className="text-brass">—</span>{p}</li>)}
                                </ul>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* Tournaments */}
            <section className="bg-night">
                <div className="mx-auto max-w-[1240px] px-5 py-20 md:px-8">
                    <div className="flex flex-wrap items-end justify-between gap-4">
                        <div>
                            <p className="eyebrow-gold mb-3">On the calendar</p>
                            <h2 className="font-display text-[40px] leading-tight text-cream">Tournaments</h2>
                        </div>
                        <Link href="/tournaments" className="btn btn-dark-outline">All tournaments <ArrowRight className="size-4" /></Link>
                    </div>
                    <div className="mt-10 grid gap-4 md:grid-cols-3">
                        {tournaments.length === 0 && <p className="text-cream/60">No tournaments open right now. Check back soon.</p>}
                        {tournaments.map((t) => (
                            <Link key={t.id} href={`/tournaments/${t.slug}`} className="group rounded-xl border border-line-dark bg-[#111714] p-6 transition-colors hover:border-brass/60">
                                <div className="flex items-center justify-between text-[12px]">
                                    <span className="eyebrow text-brass">{t.game} · {t.format === 'round_robin' ? 'League' : 'Knockout'}</span>
                                    <span className="text-cream/50">{t.status === 'registration' ? 'Registration open' : 'In progress'}</span>
                                </div>
                                <h3 className="mt-3 font-display text-[22px] text-cream group-hover:text-brass-light">{t.name}</h3>
                                <p className="mt-1 text-[13.5px] text-cream/55">Starts {dateShort(t.starts_at)} · race to {t.race_to}</p>
                                <div className="mt-5 flex items-end justify-between border-t border-line-dark pt-4">
                                    <div><p className="eyebrow text-cream/40">Prize pool</p><p className="tabular font-mono text-[17px] text-cream">{rupiah(t.prize_pool)}</p></div>
                                    <div className="text-right"><p className="eyebrow text-cream/40">Players</p><p className="tabular font-mono text-[17px] text-cream">{t.registered}/{t.max_players}</p></div>
                                </div>
                            </Link>
                        ))}
                    </div>
                </div>
            </section>
        </PublicLayout>
    );
}
