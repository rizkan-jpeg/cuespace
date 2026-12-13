import { Link } from '@inertiajs/react';
import { Check } from 'lucide-react';
import { PageHeader, Pagination, Panel, TierMark } from '@/components/cue/ui';
import MemberLayout from '@/layouts/member-layout';
import { date, rupiah } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Paginated } from '@/types';

interface Tier { id: number; name: string; slug: string; min_points: number; table_discount_percent: number; fnb_discount_percent: number; points_multiplier: number; booking_window_days: number; color: string; perks: string[] | null }
interface Entry { id: number; points: number; balance_after: number; reason: string; description: string | null; at: string }

export default function Membership({ tiers, current, points, lifetime, ledger, rate }: { tiers: Tier[]; current: number | null; points: number; lifetime: number; ledger: Paginated<Entry>; rate: number }) {
    return (
        <MemberLayout title="Membership">
            <PageHeader eyebrow="Membership" title="Your club card" description={`Earn 1 point per ${rupiah(rate)} paid, multiplied by your tier. Tiers follow lifetime points and never drop.`}
                actions={<Link href="/my-invoices" className="btn btn-outline">Receipts</Link>} />
            <div className="mb-8 grid gap-3 sm:grid-cols-2">
                <div className="panel-dark p-5"><p className="eyebrow text-cream/50">Spendable points</p><p className="tabular mt-1 font-mono text-[34px]">{points.toLocaleString('id-ID')}</p></div>
                <div className="panel p-5"><p className="eyebrow">Lifetime points</p><p className="tabular mt-1 font-mono text-[34px]">{lifetime.toLocaleString('id-ID')}</p></div>
            </div>
            <div className="mb-8 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                {tiers.map((t) => {
                    const mine = t.id === current;
                    const reached = lifetime >= t.min_points;
                    return (
                        <div key={t.id} className={cn('rounded-xl border p-5', mine ? 'border-brass bg-night text-cream' : 'border-line bg-white', !reached && 'opacity-75')}>
                            <div className="flex items-center justify-between">
                                <TierMark tier={t} className={mine && t.slug !== 'black' ? 'border-cream/40 text-cream' : ''} />
                                {mine && <span className="chip bg-brass text-night">Current</span>}
                            </div>
                            <p className={cn('mt-3 text-[12.5px]', mine ? 'text-cream/60' : 'text-stone')}>{t.min_points ? `${t.min_points.toLocaleString('id-ID')} lifetime points` : 'On sign-up'}</p>
                            <ul className="mt-4 space-y-1.5 text-[13.5px]">
                                {[`${t.table_discount_percent}% off table time`, `${t.fnb_discount_percent}% off food & drink`, `${t.points_multiplier}× points`, `Book ${t.booking_window_days} days ahead`, ...(t.perks ?? [])].map((p) => (
                                    <li key={p} className="flex gap-2"><Check className={cn('mt-0.5 size-3.5 shrink-0', mine ? 'text-brass' : 'text-ok')} />{p}</li>
                                ))}
                            </ul>
                        </div>
                    );
                })}
            </div>
            <Panel title="Points history" padded={false}>
                {ledger.data.length === 0 ? <p className="px-5 py-8 text-center text-[14px] text-stone">Points you earn and redeem appear here.</p> : (
                    <div className="overflow-x-auto">
                        <table className="table-clean">
                            <thead><tr><th>Date</th><th>Activity</th><th className="text-right">Points</th><th className="text-right">Balance</th></tr></thead>
                            <tbody>
                                {ledger.data.map((e) => (
                                    <tr key={e.id}>
                                        <td className="whitespace-nowrap text-stone">{date(e.at)}</td>
                                        <td>{e.description ?? e.reason}</td>
                                        <td className={cn('tabular text-right font-mono', e.points >= 0 ? 'text-ok' : 'text-danger')}>{e.points >= 0 ? '+' : ''}{e.points}</td>
                                        <td className="tabular text-right font-mono">{e.balance_after.toLocaleString('id-ID')}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
                <Pagination page={ledger} />
            </Panel>
        </MemberLayout>
    );
}
