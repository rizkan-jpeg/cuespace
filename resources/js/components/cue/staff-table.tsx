import { Money } from '@/components/cue/ui';
import { rupiah } from '@/lib/format';

export type StaffRow = { name: string; role: string; invoices: number; revenue: number; sessions: number; shifts: number; hours: number; revenue_per_hour: number; cash_variance: number };

export function StaffTable({ rows }: { rows: StaffRow[] }) {
    if (rows.length === 0) return <p className="px-5 py-6 text-[14px] text-stone">No staff activity in this range.</p>;
    return (
        <div className="overflow-x-auto">
            <table className="table-clean">
                <thead><tr><th>Staff</th><th className="text-right">Shifts</th><th className="text-right">Hours</th><th className="text-right">Invoices</th><th className="text-right">Sessions</th><th className="text-right">Takings</th><th className="text-right">Per hour</th><th className="text-right">Cash variance</th></tr></thead>
                <tbody>
                    {rows.map((s) => (
                        <tr key={s.name}>
                            <td><span className="font-semibold">{s.name}</span><span className="block text-[11.5px] tracking-wide text-stone uppercase">{s.role}</span></td>
                            <td className="tabular text-right font-mono">{s.shifts}</td>
                            <td className="tabular text-right font-mono">{s.hours}</td>
                            <td className="tabular text-right font-mono">{s.invoices}</td>
                            <td className="tabular text-right font-mono">{s.sessions}</td>
                            <td className="text-right"><Money value={s.revenue} /></td>
                            <td className="text-right"><Money value={s.revenue_per_hour} /></td>
                            <td className={`tabular text-right font-mono ${s.cash_variance === 0 ? 'text-ok' : 'text-danger'}`}>{s.cash_variance > 0 ? '+' : ''}{rupiah(s.cash_variance)}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
