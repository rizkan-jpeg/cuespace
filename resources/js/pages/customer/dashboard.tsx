import { Link, usePage } from '@inertiajs/react';
import { ArrowRight, CalendarPlus, Clock, Receipt, Trophy } from 'lucide-react';
import { playedSeconds, useNow } from '@/components/cue/hooks';
import { Empty, Money, Panel, StatusBadge, TierMark } from '@/components/cue/ui';
import MemberLayout from '@/layouts/member-layout';
import { clock, date, dateShort, dayLong, minutes, rupiah, time } from '@/lib/format';
import type { InvoiceRow, LiveSession, Reservation, SharedData, TournamentCard } from '@/types';

interface Props {
    upcoming: Reservation[];
    active_session: (LiveSession & { table: string; table_name: string }) | null;
    membership: {
        tier: { name: string; slug: string; color: string; perks: string[] | null; table_discount_percent: number; fnb_discount_percent: number; points_multiplier: number } | null;
        points: number;
        lifetime: number;
        next: { name: string; min_points: number; remaining: number } | null;
    };
    stats: { visits: number; hours: number; spent: number; favourite_table: string | null };
    recent: InvoiceRow[];
    tournaments: (TournamentCard & { joined: boolean })[];
}

export default function CustomerDashboard({ upcoming, active_session, membership, stats, recent, tournaments }: Props) {
    const { auth } = usePage<SharedData>().props;
    const now = useNow();
    const progress = membership.next ? Math.min(100, (membership.lifetime / membership.next.min_points) * 100) : 100;
    const hour = Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hour12: false, timeZone: 'Asia/Jakarta' }).format(now));
    const greet = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

    return (
        <MemberLayout title="Home">
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
                <div>
                    <p className="eyebrow-gold mb-2">{dayLong(new Date(now).toISOString())}</p>
                    <h1 className="font-display text-[36px] leading-tight">{greet}, {auth.user.name.split(' ')[0]}.</h1>
                </div>
                <Link href="/book" className="btn btn-primary btn-lg"><CalendarPlus className="size-4" /> Book a table</Link>
            </div>

            {active_session && (
                <Link href="/my-table" className="felt-texture mb-6 flex flex-wrap items-center justify-between gap-4 rounded-xl p-6 text-cream">
                    <div>
                        <p className="eyebrow-gold">You're on {active_session.table_name}</p>
                        <p className="tabular mt-1 font-mono text-[40px] leading-none">{clock(playedSeconds(active_session, now))}</p>
                        <p className="mt-2 text-[13.5px] text-cream/70">{active_session.status === 'paused' ? 'Clock paused' : `Booked until ${time(active_session.expected_end)}`}</p>
                    </div>
                    <span className="btn btn-gold">Order to the table <ArrowRight className="size-4" /></span>
                </Link>
            )}

            <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
                <div className="space-y-6">
                    <Panel title="Upcoming bookings" action={<Link href="/bookings" className="text-[13px] font-semibold text-felt hover:underline">All bookings</Link>} padded={false}>
                        {upcoming.length === 0 ? (
                            <Empty icon={<CalendarPlus className="size-7" />} title="No tables booked" action={<Link href="/book" className="btn btn-outline btn-sm">Find a table</Link>}>
                                Reserve ahead and skip the queue at the door.
                            </Empty>
                        ) : (
                            <ul className="divide-y divide-line">
                                {upcoming.map((r) => (
                                    <li key={r.id}>
                                        <Link href={`/bookings/${r.code}`} className="flex items-center gap-4 px-5 py-4 hover:bg-paper">
                                            <div className="w-16 shrink-0 rounded-md bg-night py-2 text-center text-cream">
                                                <p className="text-[10.5px] tracking-[0.16em] text-brass uppercase">{dateShort(r.starts_at).split(' ')[0]}</p>
                                                <p className="font-display text-[22px] leading-none">{dateShort(r.starts_at).split(' ')[1]}</p>
                                            </div>
                                            <div className="min-w-0 flex-1">
                                                <p className="font-semibold">{r.table?.name} <span className="font-normal text-stone">· {r.table?.code}</span></p>
                                                <p className="text-[13.5px] text-stone">{time(r.starts_at)}–{time(r.ends_at)} · {minutes(r.duration_minutes)} · {r.party_size} players</p>
                                            </div>
                                            <StatusBadge status={r.status} />
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </Panel>

                    <Panel title="Recent receipts" action={<Link href="/my-invoices" className="text-[13px] font-semibold text-felt hover:underline">All receipts</Link>} padded={false}>
                        {recent.length === 0 ? <Empty icon={<Receipt className="size-7" />} title="No receipts yet">Your invoices appear here after each visit.</Empty> : (
                            <table className="table-clean">
                                <tbody>
                                    {recent.map((i) => (
                                        <tr key={i.id}>
                                            <td><Link href={`/invoices/${i.number}`} className="font-mono text-[13px] text-felt hover:underline">{i.number}</Link><p className="text-[12.5px] text-stone">{date(i.paid_at)}</p></td>
                                            <td className="text-[13.5px] text-stone">{i.type.replace(/_/g, ' ')}</td>
                                            <td><StatusBadge status={i.status} /></td>
                                            <td className="text-right"><Money value={i.total} /></td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )}
                    </Panel>
                </div>

                <div className="space-y-6">
                    <section className="overflow-hidden rounded-xl bg-night text-cream">
                        <div className="p-6">
                            <div className="flex items-center justify-between">
                                <p className="eyebrow text-cream/50">Membership</p>
                                <TierMark tier={membership.tier} className={membership.tier?.slug === 'black' ? 'border-brass' : 'border-cream/40 text-cream'} />
                            </div>
                            <p className="tabular mt-4 font-mono text-[38px] leading-none">{membership.points.toLocaleString('id-ID')}</p>
                            <p className="mt-1 text-[13px] text-cream/60">points to spend · {membership.lifetime.toLocaleString('id-ID')} lifetime</p>
                            <div className="mt-5 h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-brass" style={{ width: `${progress}%` }} /></div>
                            <p className="mt-2 text-[12.5px] text-cream/60">
                                {membership.next ? `${membership.next.remaining.toLocaleString('id-ID')} points to ${membership.next.name}` : 'Top tier reached. Thank you.'}
                            </p>
                        </div>
                        <div className="grid grid-cols-3 border-t border-line-dark text-center">
                            <div className="p-3"><p className="font-display text-[20px]">{membership.tier?.table_discount_percent ?? 0}%</p><p className="text-[11px] text-cream/50">tables</p></div>
                            <div className="border-x border-line-dark p-3"><p className="font-display text-[20px]">{membership.tier?.fnb_discount_percent ?? 0}%</p><p className="text-[11px] text-cream/50">food & drink</p></div>
                            <div className="p-3"><p className="font-display text-[20px]">{membership.tier?.points_multiplier ?? 1}×</p><p className="text-[11px] text-cream/50">points</p></div>
                        </div>
                    </section>

                    <div className="grid grid-cols-2 gap-3">
                        {[
                            ['Visits', stats.visits.toLocaleString('id-ID')],
                            ['Hours played', stats.hours.toLocaleString('id-ID')],
                            ['Spent', rupiah(stats.spent)],
                            ['Favourite', stats.favourite_table ?? '—'],
                        ].map(([k, v]) => (
                            <div key={k} className="panel p-4"><p className="eyebrow">{k}</p><p className="tabular mt-1 font-mono text-[17px]">{v}</p></div>
                        ))}
                    </div>

                    <Panel title="Open tournaments" action={<Trophy className="size-4 text-brass" />}>
                        {tournaments.length === 0 ? <p className="text-[14px] text-stone">Nothing open right now.</p> : (
                            <ul className="space-y-4">
                                {tournaments.map((t) => (
                                    <li key={t.id}>
                                        <Link href={`/tournaments/${t.slug}`} className="group block">
                                            <p className="font-semibold group-hover:text-felt">{t.name}</p>
                                            <p className="flex items-center gap-1.5 text-[13px] text-stone"><Clock className="size-3.5" /> {dateShort(t.starts_at)} · {t.registered}/{t.max_players} players · {t.entry_fee ? rupiah(t.entry_fee) : 'Free'}</p>
                                            {t.joined && <span className="mt-1 inline-block chip bg-ok/12 text-ok">You're in</span>}
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </Panel>
                </div>
            </div>
        </MemberLayout>
    );
}
