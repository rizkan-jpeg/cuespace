import { Head, Link, usePage } from '@inertiajs/react';
import {
    BadgePercent, BarChart3, Boxes, CalendarDays, ClipboardList, Clock3, CreditCard, FileText, LayoutGrid, LogOut, Menu, Package,
    Receipt, ScrollText, Settings, ShoppingBag, Trophy, Users, UserCog, Wallet, X,
} from 'lucide-react';
import { ReactNode, useState } from 'react';
import { Logo } from '@/components/cue/brand';
import { FlashToaster, NotificationBell } from '@/components/cue/chrome';
import { time } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Role, SharedData } from '@/types';

type Item = { label: string; href: string; icon: typeof LayoutGrid; match: string };
type Group = { title: string; roles: Role[]; items: Item[] };

const groups: Group[] = [
    { title: 'Owner', roles: ['owner'], items: [
        { label: 'Executive overview', href: '/owner', icon: BarChart3, match: '/owner$' },
        { label: 'Reports', href: '/owner/reports', icon: FileText, match: '/owner/reports' },
        { label: 'Staff performance', href: '/owner/staff', icon: UserCog, match: '/owner/staff' },
    ] },
    { title: 'Point of sale', roles: ['cashier', 'admin'], items: [
        { label: 'Floor', href: '/pos', icon: LayoutGrid, match: '/pos(/sessions.*)?$' },
        { label: 'Counter sale', href: '/pos/counter', icon: ShoppingBag, match: '/pos/counter' },
        { label: 'Invoices', href: '/pos/invoices', icon: Receipt, match: '/pos/invoices' },
        { label: 'My shift', href: '/pos/shift', icon: Clock3, match: '/pos/shift' },
    ] },
    { title: 'Venue', roles: ['admin', 'owner'], items: [
        { label: 'Operations', href: '/admin', icon: ClipboardList, match: '/admin$' },
        { label: 'Reservations', href: '/admin/reservations', icon: CalendarDays, match: '/admin/reservations' },
        { label: 'Tables & floor', href: '/admin/tables', icon: LayoutGrid, match: '/admin/tables' },
        { label: 'Rates & happy hour', href: '/admin/rates', icon: Wallet, match: '/admin/rates' },
        { label: 'Tournaments', href: '/admin/tournaments', icon: Trophy, match: '/admin/tournaments' },
    ] },
    { title: 'Catalogue', roles: ['admin', 'owner'], items: [
        { label: 'Products', href: '/admin/products', icon: Package, match: '/admin/products' },
        { label: 'Inventory', href: '/admin/inventory', icon: Boxes, match: '/admin/inventory' },
        { label: 'Promos', href: '/admin/promos', icon: BadgePercent, match: '/admin/promos' },
    ] },
    { title: 'People & money', roles: ['admin', 'owner'], items: [
        { label: 'Members', href: '/admin/members', icon: Users, match: '/admin/members' },
        { label: 'Staff', href: '/admin/staff', icon: UserCog, match: '/admin/staff' },
        { label: 'Transactions', href: '/admin/transactions', icon: CreditCard, match: '/admin/transactions' },
        { label: 'Audit log', href: '/admin/audit-logs', icon: ScrollText, match: '/admin/audit-logs' },
    ] },
];

export default function StaffLayout({ title, children, wide }: { title: string; children: ReactNode; wide?: boolean }) {
    const { auth, shift } = usePage<SharedData>().props;
    const path = typeof window !== 'undefined' ? window.location.pathname : '';
    const [open, setOpen] = useState(false);
    const role = auth.user.role;

    const nav = (
        <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
            {groups.filter((g) => g.roles.includes(role)).map((g) => (
                <div key={g.title}>
                    <p className="mb-1.5 px-3 text-[10.5px] font-semibold tracking-[0.2em] text-cream/40 uppercase">{g.title}</p>
                    <ul className="space-y-0.5">
                        {g.items.map((i) => {
                            const active = new RegExp(i.match).test(path);
                            return (
                                <li key={i.href}>
                                    <Link href={i.href} onClick={() => setOpen(false)}
                                        className={cn('flex items-center gap-3 rounded-md px-3 py-2 text-[14px] transition-colors',
                                            active ? 'bg-felt text-cream shadow-[inset_2px_0_0_var(--color-brass)]' : 'text-cream/70 hover:bg-white/5 hover:text-cream')}>
                                        <i.icon className={cn('size-[17px]', active ? 'text-brass-light' : 'text-cream/50')} />
                                        {i.label}
                                    </Link>
                                </li>
                            );
                        })}
                    </ul>
                </div>
            ))}
        </nav>
    );

    const account = (
        <div className="border-t border-line-dark p-3">
            <div className="flex items-center gap-3 rounded-md px-2 py-2">
                <div className="grid size-9 place-items-center rounded-full bg-felt font-display text-[15px] text-brass-light">{auth.user.name.charAt(0)}</div>
                <div className="min-w-0 flex-1">
                    <p className="truncate text-[13.5px] font-semibold text-cream">{auth.user.name}</p>
                    <p className="text-[11px] tracking-[0.16em] text-brass uppercase">{role}</p>
                </div>
                <Link href={route('profile.edit')} className="grid size-8 place-items-center rounded-md text-cream/60 hover:bg-white/5 hover:text-cream" aria-label="Settings">
                    <Settings className="size-4" />
                </Link>
                <Link href={route('logout')} method="post" as="button" className="grid size-8 place-items-center rounded-md text-cream/60 hover:bg-white/5 hover:text-cream" aria-label="Log out">
                    <LogOut className="size-4" />
                </Link>
            </div>
        </div>
    );

    return (
        <div className="min-h-screen bg-paper">
            <Head title={title} />
            <aside className="fixed inset-y-0 left-0 z-40 hidden w-[248px] flex-col bg-night lg:flex">
                <div className="px-5 pt-5 pb-4"><Logo href="/dashboard" /></div>
                <div className="rule-gold mx-5 opacity-50" />
                {nav}
                {account}
            </aside>
            {open && (
                <div className="fixed inset-0 z-50 flex lg:hidden">
                    <div className="flex w-[270px] flex-col bg-night">
                        <div className="flex items-center justify-between px-5 pt-5 pb-4">
                            <Logo href="/dashboard" />
                            <button type="button" onClick={() => setOpen(false)} className="text-cream/70" aria-label="Close menu"><X className="size-5" /></button>
                        </div>
                        {nav}
                        {account}
                    </div>
                    <button type="button" aria-label="Close menu" className="flex-1 bg-night/60" onClick={() => setOpen(false)} />
                </div>
            )}
            <div className="lg:pl-[248px]">
                <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-line bg-paper/95 px-4 backdrop-blur-sm md:px-8 no-print">
                    <button type="button" className="btn btn-ghost btn-sm -ml-2 lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu"><Menu className="size-5" /></button>
                    <p className="truncate text-[13.5px] text-stone">{title}</p>
                    <div className="ml-auto flex items-center gap-2">
                        {(role === 'cashier' || role === 'admin') && (
                            <Link href="/pos/shift" className={cn('hidden items-center gap-2 rounded-full border px-3 py-1 text-[12.5px] font-semibold sm:inline-flex',
                                shift ? 'border-ok/30 bg-ok/10 text-ok' : 'border-warn/40 bg-warn/10 text-warn')}>
                                <span className={cn('size-1.5 rounded-full', shift ? 'bg-ok animate-pulse-soft' : 'bg-warn')} />
                                {shift ? `Shift open since ${time(shift.opened_at)}` : 'No open shift'}
                            </Link>
                        )}
                        <NotificationBell />
                    </div>
                </header>
                <main className={cn('mx-auto px-4 py-7 md:px-8', wide ? 'max-w-[1500px]' : 'max-w-[1240px]')}>{children}</main>
            </div>
            <FlashToaster />
        </div>
    );
}
