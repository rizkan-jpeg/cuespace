import { Link } from '@inertiajs/react';
import { Trophy } from 'lucide-react';
import { Empty, PageHeader, StatusBadge } from '@/components/cue/ui';
import RoleLayout from '@/layouts/role-layout';
import { dateShort, rupiah } from '@/lib/format';
import type { TournamentCard } from '@/types';

export default function TournamentsIndex({ tournaments }: { tournaments: TournamentCard[] }) {
    return (
        <RoleLayout title="Tournaments">
            <PageHeader eyebrow="Compete" title="Tournaments" description="Knockout brackets and round-robin leagues, drawn and scored live by the venue." />
            {tournaments.length === 0 ? <div className="panel"><Empty icon={<Trophy className="size-7" />} title="No tournaments yet" /></div> : (
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {tournaments.map((t) => (
                        <Link key={t.id} href={`/tournaments/${t.slug}`} className="group flex flex-col rounded-xl border border-line bg-white p-5 transition-colors hover:border-brass">
                            <div className="flex items-center justify-between">
                                <span className="eyebrow-gold">{t.game} · {t.format === 'round_robin' ? 'League' : 'Knockout'}</span>
                                <StatusBadge status={t.status} />
                            </div>
                            <h2 className="mt-3 font-display text-[22px] leading-tight group-hover:text-felt">{t.name}</h2>
                            <p className="mt-1 text-[13.5px] text-stone">{dateShort(t.starts_at)} · race to {t.race_to}</p>
                            {t.champion && <p className="mt-3 flex items-center gap-1.5 text-[13.5px]"><Trophy className="size-4 text-brass" /> Champion: <strong>{t.champion}</strong></p>}
                            <div className="mt-auto grid grid-cols-3 gap-2 border-t border-line pt-4 text-[12px]">
                                <div><p className="text-stone">Players</p><p className="tabular font-mono text-[14px]">{t.registered}/{t.max_players}</p></div>
                                <div><p className="text-stone">Entry</p><p className="tabular font-mono text-[14px]">{t.entry_fee ? rupiah(t.entry_fee) : 'Free'}</p></div>
                                <div><p className="text-stone">Prize pool</p><p className="tabular font-mono text-[14px]">{rupiah(t.prize_pool)}</p></div>
                            </div>
                        </Link>
                    ))}
                </div>
            )}
        </RoleLayout>
    );
}
