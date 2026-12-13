import { Trophy } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { TournamentDetail, TournamentMatch } from '@/types';

const roundName = (r: number, total: number) => (r === total ? 'Final' : r === total - 1 ? 'Semi-finals' : r === total - 2 ? 'Quarter-finals' : `Round ${r}`);

function Slot({ m, side }: { m: TournamentMatch; side: 1 | 2 }) {
    const p = side === 1 ? m.player1 : m.player2;
    const score = side === 1 ? m.score1 : m.score2;
    const won = p && m.winner_id === p.id;
    return (
        <div className={cn('flex items-center justify-between gap-2 px-3 py-1.5 text-[13px]', won ? 'bg-felt text-cream' : 'text-ink', side === 1 && 'border-b border-line')}>
            <span className={cn('truncate', !p && 'text-stone italic', won && 'font-semibold')}>{p?.name ?? (m.status === 'bye' && side === 2 ? 'bye' : 'TBD')}</span>
            <span className="tabular font-mono">{score ?? ''}</span>
        </div>
    );
}

export function MatchCard({ m, onClick }: { m: TournamentMatch; onClick?: (m: TournamentMatch) => void }) {
    const editable = !!onClick && (m.status === 'ready' || m.status === 'completed');
    return (
        <button type="button" disabled={!editable} onClick={() => onClick?.(m)}
            className={cn('w-full overflow-hidden rounded-md border bg-white text-left', m.status === 'ready' ? 'border-brass' : 'border-line', editable && 'hover:shadow-md', m.status === 'bye' && 'opacity-60')}>
            <Slot m={m} side={1} />
            <Slot m={m} side={2} />
            {m.table && <div className="border-t border-line bg-paper px-3 py-0.5 text-[10.5px] tracking-wide text-stone uppercase">Table {m.table}</div>}
        </button>
    );
}

export function Bracket({ t, onMatch }: { t: TournamentDetail; onMatch?: (m: TournamentMatch) => void }) {
    const rounds = Math.max(0, ...t.matches.map((m) => m.round));
    if (!rounds) return null;
    return (
        <div className="overflow-x-auto pb-2">
            <div className="flex min-w-max gap-6">
                {Array.from({ length: rounds }, (_, i) => i + 1).map((r) => {
                    const ms = t.matches.filter((m) => m.round === r);
                    return (
                        <div key={r} className="flex w-[220px] flex-col">
                            <p className="eyebrow mb-3">{roundName(r, rounds)}</p>
                            <div className="flex flex-1 flex-col justify-around gap-3">
                                {ms.map((m) => <MatchCard key={m.id} m={m} onClick={onMatch} />)}
                            </div>
                        </div>
                    );
                })}
                {t.champion && (
                    <div className="flex w-[180px] flex-col justify-center">
                        <div className="rounded-lg bg-night p-4 text-center text-cream">
                            <Trophy className="mx-auto size-6 text-brass" />
                            <p className="eyebrow mt-2 text-brass">Champion</p>
                            <p className="mt-1 font-display text-[18px]">{t.champion}</p>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}

export function Standings({ t }: { t: TournamentDetail }) {
    return (
        <table className="table-clean">
            <thead><tr><th>#</th><th>Player</th><th className="text-right">P</th><th className="text-right">W</th><th className="text-right">L</th><th className="text-right">Racks</th><th className="text-right">+/−</th></tr></thead>
            <tbody>
                {t.standings.map((s, i) => (
                    <tr key={s.user_id}>
                        <td className="font-display text-[16px] text-brass-deep">{i + 1}</td>
                        <td className="font-semibold">{s.name}</td>
                        <td className="tabular text-right font-mono">{s.played}</td>
                        <td className="tabular text-right font-mono">{s.won}</td>
                        <td className="tabular text-right font-mono">{s.lost}</td>
                        <td className="tabular text-right font-mono">{s.frames_for}–{s.frames_against}</td>
                        <td className={cn('tabular text-right font-mono', s.diff > 0 ? 'text-ok' : s.diff < 0 ? 'text-danger' : '')}>{s.diff > 0 ? '+' : ''}{s.diff}</td>
                    </tr>
                ))}
            </tbody>
        </table>
    );
}

export function Fixtures({ t, onMatch }: { t: TournamentDetail; onMatch?: (m: TournamentMatch) => void }) {
    const rounds = Math.max(0, ...t.matches.map((m) => m.round));
    return (
        <div className="grid gap-5 md:grid-cols-2">
            {Array.from({ length: rounds }, (_, i) => i + 1).map((r) => (
                <div key={r}>
                    <p className="eyebrow mb-2">Matchday {r}</p>
                    <div className="space-y-2">{t.matches.filter((m) => m.round === r).map((m) => <MatchCard key={m.id} m={m} onClick={onMatch} />)}</div>
                </div>
            ))}
        </div>
    );
}
