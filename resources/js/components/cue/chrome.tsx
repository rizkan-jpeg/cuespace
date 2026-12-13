import { Link, router, usePage } from '@inertiajs/react';
import { Bell, CheckCheck, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { relative } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { SharedData } from '@/types';

export function FlashToaster() {
    const { flash } = usePage<SharedData>().props;
    const [items, setItems] = useState<{ id: number; tone: 'success' | 'error'; text: string }[]>([]);
    useEffect(() => {
        const next: typeof items = [];
        if (flash?.success) next.push({ id: Date.now(), tone: 'success', text: flash.success });
        if (flash?.error) next.push({ id: Date.now() + 1, tone: 'error', text: flash.error });
        if (!next.length) return;
        setItems((cur) => [...cur, ...next]);
        const t = setTimeout(() => setItems((cur) => cur.filter((i) => !next.some((n) => n.id === i.id))), 5000);
        return () => clearTimeout(t);
    }, [flash]);
    return (
        <div className="pointer-events-none fixed right-4 bottom-4 z-[60] flex w-[min(380px,calc(100vw-2rem))] flex-col gap-2" aria-live="polite">
            {items.map((i) => (
                <div key={i.id} role="status"
                    className={cn('pointer-events-auto flex items-start gap-3 rounded-lg border px-4 py-3 text-[14px] shadow-lg animate-in slide-in-from-bottom-2',
                        i.tone === 'success' ? 'border-felt-bright/40 bg-night text-cream' : 'border-danger/40 bg-[#2a0f0b] text-cream')}>
                    <span className={cn('mt-1.5 size-2 shrink-0 rounded-full', i.tone === 'success' ? 'bg-brass' : 'bg-danger')} />
                    <span className="flex-1">{i.text}</span>
                    <button type="button" onClick={() => setItems((c) => c.filter((x) => x.id !== i.id))} className="text-cream/60 hover:text-cream" aria-label="Dismiss">
                        <X className="size-4" />
                    </button>
                </div>
            ))}
        </div>
    );
}

export function NotificationBell({ dark = false }: { dark?: boolean }) {
    const { notifications } = usePage<SharedData>().props;
    const [open, setOpen] = useState(false);
    const ref = useRef<HTMLDivElement>(null);
    useEffect(() => {
        const close = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
        document.addEventListener('mousedown', close);
        return () => document.removeEventListener('mousedown', close);
    }, []);
    if (!notifications) return null;
    return (
        <div className="relative" ref={ref}>
            <button type="button" onClick={() => setOpen((o) => !o)} aria-label={`Notifications, ${notifications.unread} unread`}
                className={cn('relative grid size-9 place-items-center rounded-md transition-colors', dark ? 'text-cream/80 hover:bg-white/5 hover:text-cream' : 'text-ink-soft hover:bg-cream')}>
                <Bell className="size-[18px]" />
                {notifications.unread > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 grid min-w-[18px] place-items-center rounded-full bg-brass px-1 text-[10px] leading-[18px] font-bold text-night">
                        {notifications.unread > 99 ? '99+' : notifications.unread}
                    </span>
                )}
            </button>
            {open && (
                <div className="absolute right-0 z-50 mt-2 w-[min(360px,calc(100vw-1.5rem))] overflow-hidden rounded-lg border border-line bg-white text-ink shadow-xl">
                    <div className="flex items-center justify-between border-b border-line px-4 py-3">
                        <p className="font-display text-[16px]">Notifications</p>
                        {notifications.unread > 0 && (
                            <button type="button" className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-felt hover:underline"
                                onClick={() => router.post(route('notifications.read-all'), {}, { preserveScroll: true })}>
                                <CheckCheck className="size-3.5" /> Mark all read
                            </button>
                        )}
                    </div>
                    <ul className="max-h-[380px] overflow-y-auto">
                        {notifications.latest.length === 0 && <li className="px-4 py-8 text-center text-[14px] text-stone">You're all caught up.</li>}
                        {notifications.latest.map((n) => (
                            <li key={n.id}>
                                <button type="button" onClick={() => router.post(route('notifications.read', n.id))}
                                    className={cn('flex w-full gap-3 border-b border-line/70 px-4 py-3 text-left hover:bg-paper', !n.read && 'bg-cream/50')}>
                                    <span className={cn('mt-1.5 size-2 shrink-0 rounded-full', n.read ? 'bg-transparent' : 'bg-brass')} />
                                    <span className="min-w-0 flex-1">
                                        <span className="block text-[13.5px] font-semibold">{n.title}</span>
                                        <span className="line-clamp-2 block text-[13px] text-stone">{n.body}</span>
                                        <span className="mt-0.5 block text-[11.5px] text-stone/80">{relative(n.at)}</span>
                                    </span>
                                </button>
                            </li>
                        ))}
                    </ul>
                    <Link href={route('notifications.index')} className="block border-t border-line bg-paper px-4 py-2.5 text-center text-[13px] font-semibold text-felt hover:bg-cream">
                        View all
                    </Link>
                </div>
            )}
        </div>
    );
}
