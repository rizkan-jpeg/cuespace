import { useForm } from '@inertiajs/react';
import { Field } from '@/components/cue/ui';

export type TournamentFields = { name: string; format: string; game: string; max_players: number; entry_fee: number; prize_pool: number; race_to: number; registration_closes_at: string; starts_at: string; description: string; rules: string };

export function useTournamentForm(initial: TournamentFields) {
    return useForm<TournamentFields>(initial);
}

export function TournamentFormFields({ form }: { form: ReturnType<typeof useTournamentForm> }) {
    const { data, setData, errors } = form;
    return (
        <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Name" className="sm:col-span-2" error={errors.name}><input className="input" value={data.name} onChange={(e) => setData('name', e.target.value)} /></Field>
            <Field label="Format" error={errors.format}><select className="input" value={data.format} onChange={(e) => setData('format', e.target.value)}><option value="single_elimination">Single elimination</option><option value="round_robin">Round robin</option></select></Field>
            <Field label="Game" error={errors.game}><select className="input" value={data.game} onChange={(e) => setData('game', e.target.value)}><option>8-ball</option><option>9-ball</option><option>10-ball</option></select></Field>
            <Field label="Max players" error={errors.max_players} hint={data.format === 'round_robin' ? 'Up to 12 for a league' : 'Byes fill non-power-of-two brackets'}><input className="input" type="number" min={3} max={64} value={data.max_players} onChange={(e) => setData('max_players', Number(e.target.value))} /></Field>
            <Field label="Race to" error={errors.race_to}><input className="input" type="number" min={1} max={15} value={data.race_to} onChange={(e) => setData('race_to', Number(e.target.value))} /></Field>
            <Field label="Entry fee (Rp)" error={errors.entry_fee}><input className="input tabular font-mono" type="number" step={5000} min={0} value={data.entry_fee} onChange={(e) => setData('entry_fee', Number(e.target.value))} /></Field>
            <Field label="Prize pool (Rp)" error={errors.prize_pool}><input className="input tabular font-mono" type="number" step={50000} min={0} value={data.prize_pool} onChange={(e) => setData('prize_pool', Number(e.target.value))} /></Field>
            <Field label="Registration closes" error={errors.registration_closes_at}><input className="input" type="datetime-local" value={data.registration_closes_at} onChange={(e) => setData('registration_closes_at', e.target.value)} /></Field>
            <Field label="Starts" error={errors.starts_at}><input className="input" type="datetime-local" value={data.starts_at} onChange={(e) => setData('starts_at', e.target.value)} /></Field>
            <Field label="Description" className="sm:col-span-2" error={errors.description}><textarea className="input" rows={2} value={data.description} onChange={(e) => setData('description', e.target.value)} /></Field>
            <Field label="Rules" className="sm:col-span-2" error={errors.rules}><textarea className="input" rows={3} value={data.rules} onChange={(e) => setData('rules', e.target.value)} /></Field>
        </div>
    );
}

/** ISO → value for <input type="datetime-local"> in venue time. */
export const toLocalInput = (iso: string) => new Date(new Date(iso).getTime() + 7 * 3600000).toISOString().slice(0, 16);
