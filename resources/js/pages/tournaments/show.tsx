import { Link, router, useForm } from '@inertiajs/react';
import { ArrowLeft, CalendarClock, Coins, LoaderCircle, Trophy, Users } from 'lucide-react';
import { useState } from 'react';
import { Bracket, Fixtures, Standings } from '@/components/cue/bracket';
import { Modal, Panel, StatusBadge } from '@/components/cue/ui';
import RoleLayout from '@/layouts/role-layout';
import { dateTime, rupiah } from '@/lib/format';
import type { TournamentDetail } from '@/types';

export default function TournamentShow({ tournament: t, registration, can_register, payment_methods }: { tournament: TournamentDetail; registration: string | null; can_register: boolean; payment_methods: Record<string, string> }) {
    const [open, setOpen] = useState(false);
    const form = useForm({ method: 'qris_sim' });
    const joined = registration === 'confirmed';
    return (
        <RoleLayout title={t.name}>
            <Link href="/tournaments" className="mb-5 inline-flex items-center gap-1.5 text-[13.5px] text-stone hover:text-ink"><ArrowLeft className="size-4" /> All tournaments</Link>
            <section className="felt-texture mb-6 overflow-hidden rounded-xl text-cream">
                <div className="flex flex-wrap items-end justify-between gap-6 p-6 md:p-8">
                    <div className="max-w-2xl">
                        <p className="eyebrow-gold">{t.game} · {t.format === 'round_robin' ? 'Round-robin league' : 'Single elimination'} · race to {t.race_to}</p>
                        <h1 className="mt-2 font-display text-[38px] leading-tight">{t.name}</h1>
                        {t.description && <p className="mt-3 text-[15px] text-cream/75">{t.description}</p>}
                    </div>
                    <div className="flex flex-col items-start gap-2 md:items-end">
                        <StatusBadge status={t.status} />
                        {joined && <span className="chip bg-brass text-night">You're registered</span>}
                        {can_register && !joined && <button type="button" className="btn btn-gold btn-lg" onClick={() => setOpen(true)}>Register · {t.entry_fee ? rupiah(t.entry_fee) : 'Free'}</button>}
                        {can_register && joined && <button type="button" className="btn btn-dark-outline btn-sm" onClick={() => confirm('Withdraw and refund your entry fee?') && router.delete(route('tournaments.withdraw', t.slug), { preserveScroll: true })}>Withdraw</button>}
                        {!can_register && t.status === 'registration' && !joined && <Link href={route('login')} className="btn btn-gold">Sign in to register</Link>}
                    </div>
                </div>
                <div className="grid grid-cols-2 border-t border-white/10 bg-night/30 text-[13px] md:grid-cols-4">
                    {[
                        [CalendarClock, 'Starts', dateTime(t.starts_at)],
                        [CalendarClock, 'Registration closes', dateTime(t.registration_closes_at)],
                        [Users, 'Players', `${t.registered} / ${t.max_players}`],
                        [Coins, 'Prize pool', rupiah(t.prize_pool)],
                    ].map(([Icon, k, v], i) => {
                        const I = Icon as typeof Users;
                        return <div key={i} className="flex items-center gap-3 border-white/10 p-4 md:border-r last:border-r-0"><I className="size-4 text-brass" /><div><p className="text-cream/50">{k as string}</p><p className="font-semibold">{v as string}</p></div></div>;
                    })}
                </div>
            </section>

            <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
                <div className="space-y-6">
                    {t.matches.length === 0 ? (
                        <Panel title="Draw"><p className="text-[14px] text-stone">The draw is made when registration closes. Seeds are announced on the day.</p></Panel>
                    ) : t.format === 'single_elimination' ? (
                        <Panel title="Bracket"><Bracket t={t} /></Panel>
                    ) : (
                        <>
                            <Panel title="Standings" padded={false}><Standings t={t} /></Panel>
                            <Panel title="Fixtures"><Fixtures t={t} /></Panel>
                        </>
                    )}
                    {t.rules && <Panel title="Rules"><p className="text-[14px] whitespace-pre-line text-ink-soft">{t.rules}</p></Panel>}
                </div>
                <Panel title={`Players (${t.players.length})`} padded={false}>
                    {t.players.length === 0 ? <p className="px-5 py-6 text-[14px] text-stone">Be the first to register.</p> : (
                        <ol className="divide-y divide-line">
                            {t.players.map((p, i) => (
                                <li key={p.user_id} className="flex items-center justify-between px-5 py-2.5 text-[14px]">
                                    <span><span className="tabular mr-3 inline-block w-5 font-mono text-stone">{i + 1}</span>{p.name}</span>
                                    {p.seed && <span className="chip bg-brass/15 text-brass-deep">Seed {p.seed}</span>}
                                    {t.champion === p.name && <Trophy className="size-4 text-brass" />}
                                </li>
                            ))}
                        </ol>
                    )}
                </Panel>
            </div>

            <Modal open={open} onClose={() => setOpen(false)} title="Register">
                <p className="text-[14px] text-stone">Entry fee {t.entry_fee ? rupiah(t.entry_fee) : 'free'}. Refundable if you withdraw before registration closes.</p>
                {t.entry_fee > 0 && (
                    <div className="mt-4 grid gap-2">
                        {Object.entries(payment_methods).filter(([k]) => k !== 'cash').map(([k, v]) => (
                            <label key={k} className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2.5 text-[14px] ${form.data.method === k ? 'border-felt bg-felt/5' : 'border-line bg-white'}`}>
                                <input type="radio" className="accent-[#123b2a]" checked={form.data.method === k} onChange={() => form.setData('method', k)} /> {v}
                            </label>
                        ))}
                    </div>
                )}
                {Object.values(form.errors)[0] && <p className="mt-3 text-[13px] text-danger">{Object.values(form.errors)[0]}</p>}
                <button type="button" className="btn btn-primary btn-lg mt-5 w-full" disabled={form.processing}
                    onClick={() => form.post(route('tournaments.register', t.slug), { preserveScroll: true, onSuccess: () => setOpen(false) })}>
                    {form.processing && <LoaderCircle className="size-4 animate-spin" />} Confirm registration{t.entry_fee ? ' (simulated payment)' : ''}
                </button>
            </Modal>
        </RoleLayout>
    );
}
