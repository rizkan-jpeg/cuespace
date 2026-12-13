import { Link, router, useForm } from '@inertiajs/react';
import { ArrowLeft, Shuffle } from 'lucide-react';
import { useState } from 'react';
import { Bracket, Fixtures, Standings } from '@/components/cue/bracket';
import { TournamentFormFields, toLocalInput, useTournamentForm } from '@/components/cue/tournament-form';
import { Field, Modal, Panel, StatusBadge } from '@/components/cue/ui';
import StaffLayout from '@/layouts/staff-layout';
import { dateTime, rupiah } from '@/lib/format';
import type { TournamentDetail, TournamentMatch } from '@/types';

interface Props {
    tournament: TournamentDetail;
    registrations: { id: number; name: string; email: string; status: string; seed: number | null; at: string }[];
    tables: { id: number; code: string }[];
}

export default function AdminTournamentShow({ tournament: t, registrations, tables }: Props) {
    const [match, setMatch] = useState<TournamentMatch | null>(null);
    const [editOpen, setEditOpen] = useState(false);
    const score = useForm({ score1: 0, score2: 0, pool_table_id: '' as string | number });
    const [seeds, setSeeds] = useState<Record<number, string>>(Object.fromEntries(registrations.map((r) => [r.id, r.seed ? String(r.seed) : ''])));
    const edit = useTournamentForm({ name: t.name, format: t.format, game: t.game, max_players: t.max_players, entry_fee: t.entry_fee, prize_pool: t.prize_pool, race_to: t.race_to, registration_closes_at: toLocalInput(t.registration_closes_at), starts_at: toLocalInput(t.starts_at), description: t.description ?? '', rules: t.rules ?? '' });
    const status = (s: string) => router.put(route('admin.tournaments.update', t.slug), { status: s }, { preserveScroll: true });
    const openMatch = (m: TournamentMatch) => { setMatch(m); score.clearErrors(); score.setData({ score1: m.score1 ?? 0, score2: m.score2 ?? 0, pool_table_id: '' }); };
    const pre = t.status === 'draft' || t.status === 'registration';

    return (
        <StaffLayout title={t.name} wide>
            <Link href="/admin/tournaments" className="mb-5 inline-flex items-center gap-1.5 text-[13.5px] text-stone hover:text-ink"><ArrowLeft className="size-4" /> Tournaments</Link>
            <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
                <div>
                    <p className="eyebrow-gold">{t.game} · {t.format === 'round_robin' ? 'Round robin' : 'Single elimination'} · race to {t.race_to}</p>
                    <h1 className="mt-1 font-display text-[32px]">{t.name}</h1>
                    <p className="text-[14px] text-stone">Starts {dateTime(t.starts_at)} · registration closes {dateTime(t.registration_closes_at)} · {t.registered}/{t.max_players} players · prize {rupiah(t.prize_pool)}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={t.status} />
                    {pre && <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditOpen(true)}>Edit details</button>}
                    {t.status === 'draft' && <button type="button" className="btn btn-primary btn-sm" onClick={() => status('registration')}>Open registration</button>}
                    {t.status === 'registration' && <button type="button" className="btn btn-gold btn-sm" disabled={t.registered < 3} onClick={() => router.post(route('admin.tournaments.draw', t.slug), {}, { preserveScroll: true })}><Shuffle className="size-4" /> Make the draw</button>}
                    {pre && <button type="button" className="btn btn-ghost btn-sm text-danger" onClick={() => status('cancelled')}>Cancel event</button>}
                    <Link href={`/tournaments/${t.slug}`} className="btn btn-ghost btn-sm">Public page</Link>
                </div>
            </div>
            <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
                <div className="space-y-6">
                    {t.matches.length === 0 ? (
                        <Panel title="Draw"><p className="text-[14px] text-stone">{t.status === 'registration' ? 'When registration is done, make the draw. Seeds you set are kept; everyone else is shuffled. Byes go to the top seeds.' : 'Open registration to start taking entries.'}</p></Panel>
                    ) : t.format === 'single_elimination' ? (
                        <Panel title="Bracket · click a ready match to score it"><Bracket t={t} onMatch={openMatch} /></Panel>
                    ) : (
                        <>
                            <Panel title="Standings" padded={false}><Standings t={t} /></Panel>
                            <Panel title="Fixtures · click to score"><Fixtures t={t} onMatch={openMatch} /></Panel>
                        </>
                    )}
                </div>
                <Panel title={`Entries (${registrations.filter((r) => r.status === 'confirmed').length})`} padded={false}
                    action={t.status === 'registration' && <button type="button" className="text-[13px] font-semibold text-felt hover:underline" onClick={() => router.put(route('admin.tournaments.update', t.slug), { seeds: Object.fromEntries(Object.entries(seeds).map(([k, v]) => [k, v ? Number(v) : null])) }, { preserveScroll: true })}>Save seeds</button>}>
                    {registrations.length === 0 ? <p className="px-5 py-6 text-[14px] text-stone">No entries yet.</p> : (
                        <ul className="divide-y divide-line">
                            {registrations.map((r) => (
                                <li key={r.id} className={`flex items-center gap-3 px-5 py-2.5 ${r.status !== 'confirmed' ? 'opacity-50' : ''}`}>
                                    <span className="min-w-0 flex-1"><span className="block truncate text-[14px] font-semibold">{r.name}</span><span className="text-[12px] text-stone">{r.status}</span></span>
                                    {t.status === 'registration' && r.status === 'confirmed' ? (
                                        <input className="input h-8 w-16 text-center" type="number" min={1} placeholder="seed" value={seeds[r.id] ?? ''} onChange={(e) => setSeeds({ ...seeds, [r.id]: e.target.value })} aria-label={`Seed for ${r.name}`} />
                                    ) : r.seed ? <span className="chip bg-brass/15 text-brass-deep">#{r.seed}</span> : null}
                                </li>
                            ))}
                        </ul>
                    )}
                </Panel>
            </div>
            <Modal open={!!match} onClose={() => setMatch(null)} title="Record result">
                {match && (
                    <>
                        <p className="mb-4 text-[14px] text-stone">Race to {t.race_to}. One player must reach exactly {t.race_to}{t.format === 'single_elimination' ? '; the winner advances automatically' : ''}.</p>
                        <div className="grid grid-cols-[minmax(0,1fr)_90px] items-center gap-3">
                            <span className="font-semibold">{match.player1?.name}</span>
                            <input className="input tabular text-center font-mono text-[18px]" type="number" min={0} max={t.race_to} value={score.data.score1} onChange={(e) => score.setData('score1', Number(e.target.value))} aria-label="Player 1 score" />
                            <span className="font-semibold">{match.player2?.name}</span>
                            <input className="input tabular text-center font-mono text-[18px]" type="number" min={0} max={t.race_to} value={score.data.score2} onChange={(e) => score.setData('score2', Number(e.target.value))} aria-label="Player 2 score" />
                        </div>
                        <Field label="Table (optional)" className="mt-4"><select className="input" value={score.data.pool_table_id} onChange={(e) => score.setData('pool_table_id', e.target.value)}><option value="">—</option>{tables.map((tb) => <option key={tb.id} value={tb.id}>{tb.code}</option>)}</select></Field>
                        {Object.values(score.errors)[0] && <p className="mt-3 text-[13px] text-danger">{Object.values(score.errors)[0]}</p>}
                        <div className="mt-5 flex justify-end gap-2"><button type="button" className="btn btn-ghost" onClick={() => setMatch(null)}>Cancel</button><button type="button" className="btn btn-primary" disabled={score.processing} onClick={() => score.post(route('admin.tournaments.result', [t.slug, match.id]), { preserveScroll: true, onSuccess: () => setMatch(null) })}>Save result</button></div>
                    </>
                )}
            </Modal>
            <Modal open={editOpen} onClose={() => setEditOpen(false)} title="Edit tournament" wide>
                <TournamentFormFields form={edit} />
                <div className="mt-6 flex justify-end gap-2"><button type="button" className="btn btn-ghost" onClick={() => setEditOpen(false)}>Cancel</button><button type="button" className="btn btn-primary" disabled={edit.processing} onClick={() => edit.put(route('admin.tournaments.update', t.slug), { preserveScroll: true, onSuccess: () => setEditOpen(false) })}>Save</button></div>
            </Modal>
        </StaffLayout>
    );
}
