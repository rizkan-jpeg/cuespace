import { Head, Link, usePage } from '@inertiajs/react';
import { LogOut, Menu, Settings, X } from 'lucide-react';
import { ReactNode, useState } from 'react';
import { Logo } from '@/components/cue/brand';
import { FlashToaster, NotificationBell } from '@/components/cue/chrome';
import { TierMark } from '@/components/cue/ui';
import { cn } from '@/lib/utils';
import type { SharedData } from '@/types';

const links = [
    { label: 'Home', href: '/home', match: /^\/home/ },
    { label: 'Book a table', href: '/book', match: /^\/book$/ },
    { label: 'My bookings', href: '/bookings', match: /^\/bookings/ },
    { label: 'My table', href: '/my-table', match: /^\/my-table/ },
    { label: 'Tournaments', href: '/tournaments', match: /^\/tournaments/ },
    { label: 'Membership', href: '/membership', match: /^\/(membership|my-invoices)/ },
];

export default function MemberLayout({ title, children, hero }: { title: string; children: ReactNode; hero?: ReactNode }) {
    const { auth } = usePage<SharedData>().props;
    const path = typeof window !== 'undefined' ? window.location.pathname : '';
    const [open, setOpen] = useState(false);
    return (
        <div className="min-h-screen bg-paper">
            <Head title={title} />
            <header className="bg-night text-cream no-print">
                <div className="mx-auto flex h-16 max-w-[1180px] items-center gap-6 px-4 md:px-6">
                    <Logo href="/home" />
                    <nav className="hidden flex-1 items-center gap-1 lg:flex">
                        {links.map((l) => (
                            <Link key={l.href} href={l.href}
                                className={cn('rounded-md px-3 py-2 text-[14px] transition-colors', l.match.test(path) ? 'text-brass-light' : 'text-cream/70 hover:text-cream')}>
                                {l.label}
                            </Link>
                        ))}
                    </nav>
                    <div className="ml-auto flex items-center gap-2">
                        <span className="hidden items-center gap-2 text-[13px] md:inline-flex">
                            <TierMark tier={auth.user.tier} />
                            <span className="tabular font-mono text-cream/80">{auth.user.points.toLocaleString('id-ID')} pts</span>
                        </span>
                        <NotificationBell dark />
                        <Link href={route('profile.edit')} className="hidden size-9 place-items-center rounded-md text-cream/70 hover:bg-white/5 hover:text-cream sm:grid" aria-label="Settings"><Settings className="size-[18px]" /></Link>
                        <Link href={route('logout')} method="post" as="button" className="hidden size-9 place-items-center rounded-md text-cream/70 hover:bg-white/5 hover:text-cream sm:grid" aria-label="Log out"><LogOut className="size-[18px]" /></Link>
                        <button type="button" className="grid size-9 place-items-center lg:hidden" onClick={() => setOpen((o) => !o)} aria-label="Menu">
                            {open ? <X className="size-5" /> : <Menu className="size-5" />}
                        </button>
                    </div>
                </div>
                {open && (
                    <nav className="border-t border-line-dark px-4 pb-4 lg:hidden">
                        {links.map((l) => (
                            <Link key={l.href} href={l.href} className={cn('block rounded-md px-3 py-2.5 text-[15px]', l.match.test(path) ? 'text-brass-light' : 'text-cream/80')}>{l.label}</Link>
                        ))}
                        <div className="mt-2 flex gap-2 border-t border-line-dark pt-3">
                            <Link href={route('profile.edit')} className="btn btn-dark-outline btn-sm">Settings</Link>
                            <Link href={route('logout')} method="post" as="button" className="btn btn-dark-outline btn-sm">Log out</Link>
                        </div>
                    </nav>
                )}
            </header>
            {hero}
            <main className="mx-auto max-w-[1180px] px-4 py-8 md:px-6">{children}</main>
            <FlashToaster />
        </div>
    );
}
