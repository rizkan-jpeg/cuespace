import { Link } from '@inertiajs/react';
import { CalendarX } from 'lucide-react';
import { Empty, Money, PageHeader, Pagination, StatusBadge, Tabs } from '@/components/cue/ui';
import MemberLayout from '@/layouts/member-layout';
import { dateShort, minutes, time } from '@/lib/format';
import type { Paginated, Reservation } from '@/types';

export default function Bookings({ tab, bookings }: { tab: string; bookings: Paginated<Reservation> }) {
    return (
        <MemberLayout title="My bookings">
            <PageHeader eyebrow="Reservations" title="My bookings" actions={<Link href="/book" className="btn btn-primary">Book a table</Link>} />
            <Tabs active={tab} items={[
                { key: 'upcoming', label: 'Upcoming', href: '/bookings?tab=upcoming' },
                { key: 'past', label: 'Played', href: '/bookings?tab=past' },
                { key: 'cancelled', label: 'Cancelled & missed', href: '/bookings?tab=cancelled' },
            ]} />
            <div className="panel overflow-hidden">
                {bookings.data.length === 0 ? (
                    <Empty icon={<CalendarX className="size-7" />} title="Nothing here yet" action={tab === 'upcoming' && <Link href="/book" className="btn btn-outline btn-sm">Book a table</Link>}>
                        {tab === 'upcoming' ? 'Your next booking will show up here.' : 'No bookings in this list.'}
                    </Empty>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="table-clean">
                            <thead><tr><th>Booking</th><th>When</th><th>Table</th><th>Status</th><th className="text-right">Deposit</th></tr></thead>
                            <tbody>
                                {bookings.data.map((r) => (
                                    <tr key={r.id}>
                                        <td><Link href={`/bookings/${r.code}`} className="font-mono text-[13px] font-semibold text-felt hover:underline">{r.code}</Link></td>
                                        <td>{dateShort(r.starts_at)} <span className="text-stone">· {time(r.starts_at)}–{time(r.ends_at)} ({minutes(r.duration_minutes)})</span></td>
                                        <td>{r.table?.name}</td>
                                        <td><StatusBadge status={r.status} /></td>
                                        <td className="text-right"><Money value={r.prepaid_amount || r.quoted_amount} className={r.prepaid_amount ? '' : 'text-stone'} /></td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
                <Pagination page={bookings} />
            </div>
        </MemberLayout>
    );
}
