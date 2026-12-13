import { Link } from '@inertiajs/react';
import { Plus, Trophy } from 'lucide-react';
import { useState } from 'react';
import { TournamentFormFields, toLocalInput, useTournamentForm } from '@/components/cue/tournament-form';
import { Empty, Modal, PageHeader, Panel, StatusBadge } from '@/components/cue/ui';
import StaffLayout from '@/layouts/staff-layout';
import { dateShort, rupiah } from '@/lib/format';
import type { TournamentCard } from '@/types';

export default function AdminTournaments({ tournaments }: { tournaments: TournamentCard[] }) {
    const [open, setOpen] = useState(false);
    const week = Date.now() + 7 * 86400000;
    const form = useTournamentForm({ name: '', format: 'single_elimination', game: '8-ball', max_players: 16, entry_fee: 50000, prize_pool: 2000000, race_to: 4, registration_closes_at: toLocalInput(new Date(week).toISOString()), starts_at: toLocalInput(new Date(week + 3600000 * 3).toISOString()), description: '', rules: '' });
    return (
        <StaffLayout title="Tournaments">
            <PageHeader eyebrow="Venue" title="Tournaments" description="Create events, open registration, make the draw and record results. Brackets advance automatically."
                actions={<button type="button" className="btn btn-primary" onClick={() => setOpen(true)}><Plus className="size-4" /> New tournament</button>} />
            <Panel padded={false}>
                {tournaments.length === 0 ? <Empty icon={<Trophy className="size-7" />} title="No tournaments yet" /> : (
                    <div className="overflow-x-auto">
                        <table className="table-clean">
                            <thead><tr><th>Tournament</th><th>Format</th><th>Starts</th><th className="text-right">Players</th><th className="text-right">Entry</th><th>Status</th><th>Champion</th></tr></thead>
                            <tbody>
                                {tournaments.map((t) => (
                                    <tr key={t.id}>
                                        <td><Link href={`/admin/tournaments/${t.slug}`} className="font-semibold hover:text-felt">{t.name}</Link></td>
                                        <td className="text-[13px]">{t.game} · {t.format === 'round_robin' ? 'Round robin' : 'Knockout'}</td>
                                        <td className="text-[13px]">{dateShort(t.starts_at)}</td>
                                        <td className="tabular text-right font-mono">{t.registered}/{t.max_players}</td>
                                        <td className="tabular text-right font-mono">{t.entry_fee ? rupiah(t.entry_fee) : 'Free'}</td>
                                        <td><StatusBadge status={t.status} /></td>
                                        <td>{t.champion ?? '—'}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </Panel>
            <Modal open={open} onClose={() => setOpen(false)} title="New tournament" wide>
                <TournamentFormFields form={form} />
                <div className="mt-6 flex justify-end gap-2"><button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>Cancel</button><button type="button" className="btn btn-primary" disabled={form.processing} onClick={() => form.post(route('admin.tournaments.store'))}>Create draft</button></div>
            </Modal>
        </StaffLayout>
    );
}
