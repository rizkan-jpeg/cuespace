import { router } from '@inertiajs/react';
import { BellOff, CheckCheck } from 'lucide-react';
import { Empty, PageHeader, Pagination, Tabs } from '@/components/cue/ui';
import RoleLayout from '@/layouts/role-layout';
import { dateTime, relative } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { NotificationItem, Paginated } from '@/types';

const kindLabel: Record<string, string> = { booking: 'Booking', payment: 'Payment', stock: 'Inventory', tournament: 'Tournament', loyalty: 'Membership', system: 'CueSpace', shift: 'Shift' };

export default function Notifications({ items, filter }: { items: Paginated<NotificationItem>; filter: string }) {
    return (
        <RoleLayout title="Notifications">
            <PageHeader eyebrow="Inbox" title="Notifications"
                actions={<button type="button" className="btn btn-outline" onClick={() => router.post(route('notifications.read-all'), {}, { preserveScroll: true })}><CheckCheck className="size-4" /> Mark all read</button>} />
            <Tabs active={filter} items={[{ key: 'all', label: 'All', href: '/notifications' }, { key: 'unread', label: 'Unread', href: '/notifications?filter=unread' }]} />
            <div className="panel overflow-hidden">
                {items.data.length === 0 ? <Empty icon={<BellOff className="size-7" />} title="Nothing to show">You're all caught up.</Empty> : (
                    <ul className="divide-y divide-line">
                        {items.data.map((n) => (
                            <li key={n.id}>
                                <button type="button" onClick={() => router.post(route('notifications.read', n.id))} className={cn('flex w-full gap-4 px-5 py-4 text-left hover:bg-paper', !n.read && 'bg-cream/40')}>
                                    <span className={cn('mt-2 size-2 shrink-0 rounded-full', n.read ? 'bg-line' : 'bg-brass')} />
                                    <span className="min-w-0 flex-1">
                                        <span className="eyebrow">{kindLabel[n.kind] ?? n.kind}</span>
                                        <span className="mt-0.5 block font-semibold">{n.title}</span>
                                        <span className="block text-[14px] text-stone">{n.body}</span>
                                    </span>
                                    <span className="shrink-0 text-right text-[12.5px] text-stone" title={dateTime(n.at)}>{relative(n.at)}</span>
                                </button>
                            </li>
                        ))}
                    </ul>
                )}
                <Pagination page={items} />
            </div>
        </RoleLayout>
    );
}
