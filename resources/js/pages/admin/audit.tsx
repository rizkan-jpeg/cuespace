import { Empty, PageHeader, Pagination, Panel, Tabs } from '@/components/cue/ui';
import StaffLayout from '@/layouts/staff-layout';
import { dateTime, label } from '@/lib/format';
import type { Paginated } from '@/types';

interface Log { id: number; action: string; user: string | null; role: string | null; subject: string | null; properties: Record<string, unknown> | null; ip: string | null; at: string }

export default function Audit({ logs, groups, action }: { logs: Paginated<Log>; groups: string[]; action: string | null }) {
    return (
        <StaffLayout title="Audit log" wide>
            <PageHeader eyebrow="Money" title="Audit log" description="Every staff mutation that touches money, stock, pricing, people or schedules. Read-only." />
            <Tabs active={action ?? 'all'} items={[{ key: 'all', label: 'All', href: '/admin/audit-logs' }, ...groups.map((g) => ({ key: g, label: label(g), href: `/admin/audit-logs?action=${g}` }))]} />
            <Panel padded={false}>
                {logs.data.length === 0 ? <Empty title="No entries" /> : (
                    <div className="overflow-x-auto">
                        <table className="table-clean">
                            <thead><tr><th>When</th><th>Who</th><th>Action</th><th>Subject</th><th>Details</th></tr></thead>
                            <tbody>
                                {logs.data.map((l) => (
                                    <tr key={l.id}>
                                        <td className="text-[13px] whitespace-nowrap text-stone">{dateTime(l.at)}</td>
                                        <td>{l.user ?? 'System'}{l.role && <span className="block text-[11.5px] tracking-wide text-stone uppercase">{l.role}</span>}</td>
                                        <td className="font-mono text-[12.5px]">{l.action}</td>
                                        <td className="text-[13px]">{l.subject ?? '—'}</td>
                                        <td className="max-w-[420px] truncate font-mono text-[11.5px] text-stone" title={JSON.stringify(l.properties)}>{l.properties ? JSON.stringify(l.properties) : ''}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
                <Pagination page={logs} />
            </Panel>
        </StaffLayout>
    );
}
