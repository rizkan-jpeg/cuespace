import { Link } from '@inertiajs/react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { ReactNode, useEffect, useRef } from 'react';
import { cn } from '@/lib/utils';
import type { Paginated } from '@/types';

export function PageHeader({ eyebrow, title, description, actions }: { eyebrow?: string; title: ReactNode; description?: ReactNode; actions?: ReactNode }) {
    return (
        <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
            <div className="min-w-0">
                {eyebrow && <p className="eyebrow-gold mb-2">{eyebrow}</p>}
                <h1 className="font-display text-[30px] leading-[1.1] font-medium text-ink md:text-[34px]">{title}</h1>
                {description && <p className="mt-2 max-w-2xl text-[14.5px] text-stone">{description}</p>}
            </div>
            {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
    );
}

export function Panel({ title, action, children, className, padded = true }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string; padded?: boolean }) {
    return (
        <section className={cn('panel', className)}>
            {(title || action) && (
                <header className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5">
                    <h2 className="font-display text-[17px] font-medium">{title}</h2>
                    {action}
                </header>
            )}
            <div className={padded ? 'p-5' : ''}>{children}</div>
        </section>
    );
}

export function Stat({ label, value, hint, change, tone = 'light' }: { label: string; value: ReactNode; hint?: ReactNode; change?: number | null; tone?: 'light' | 'dark' }) {
    return (
        <div className={cn('rounded-lg border p-4', tone === 'dark' ? 'border-line-dark bg-night text-cream' : 'border-line bg-white')}>
            <p className={cn('eyebrow', tone === 'dark' && 'text-cream/60')}>{label}</p>
            <p className="tabular mt-2 font-mono text-[22px] font-medium tracking-tight">{value}</p>
            <div className="mt-1 flex items-center gap-2 text-[12.5px]">
                {change !== undefined && change !== null && (
                    <span className={cn('font-semibold tabular', change >= 0 ? 'text-ok' : 'text-danger')}>
                        {change >= 0 ? '▲' : '▼'} {Math.abs(change).toFixed(1)}%
                    </span>
                )}
                {hint && <span className={tone === 'dark' ? 'text-cream/60' : 'text-stone'}>{hint}</span>}
            </div>
        </div>
    );
}

const tones: Record<string, string> = {
    green: 'bg-ok/12 text-ok',
    gold: 'bg-brass/15 text-brass-deep',
    red: 'bg-danger/10 text-danger',
    amber: 'bg-warn/12 text-warn',
    gray: 'bg-stone/12 text-stone',
    ink: 'bg-ink text-cream',
    vip: 'bg-vip/10 text-vip',
};

export function Badge({ tone = 'gray', children, className }: { tone?: keyof typeof tones | string; children: ReactNode; className?: string }) {
    return <span className={cn('chip', tones[tone] ?? tones.gray, className)}>{children}</span>;
}

const statusTone: Record<string, string> = {
    confirmed: 'green', checked_in: 'gold', completed: 'gray', pending_payment: 'amber', cancelled: 'red', no_show: 'red', expired: 'gray',
    paid: 'green', void: 'red', refunded: 'amber',
    running: 'green', paused: 'amber', ended: 'gray',
    available: 'green', occupied: 'gold', maintenance: 'red',
    registration: 'green', ongoing: 'gold', draft: 'gray',
    ready: 'green', pending: 'gray', bye: 'gray',
};

export function StatusBadge({ status }: { status: string }) {
    return <Badge tone={statusTone[status] ?? 'gray'}>{status.replace(/_/g, ' ')}</Badge>;
}

export function Empty({ icon, title, children, action }: { icon?: ReactNode; title: string; children?: ReactNode; action?: ReactNode }) {
    return (
        <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            {icon && <div className="mb-3 text-brass">{icon}</div>}
            <p className="font-display text-[18px]">{title}</p>
            {children && <p className="mt-1 max-w-sm text-[14px] text-stone">{children}</p>}
            {action && <div className="mt-4">{action}</div>}
        </div>
    );
}

export function Field({ label, error, hint, children, className }: { label: string; error?: string; hint?: ReactNode; children: ReactNode; className?: string }) {
    return (
        <label className={cn('block', className)}>
            <span className="field-label">{label}</span>
            {children}
            {error ? <span className="mt-1 block text-[12.5px] text-danger">{error}</span> : hint ? <span className="mt-1 block text-[12.5px] text-stone">{hint}</span> : null}
        </label>
    );
}

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; wide?: boolean }) {
    const ref = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (!open) return;
        const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
        document.addEventListener('keydown', onKey);
        const prev = document.activeElement as HTMLElement | null;
        ref.current?.querySelector<HTMLElement>('input,select,textarea,button')?.focus();
        return () => {
            document.removeEventListener('keydown', onKey);
            prev?.focus();
        };
    }, [open, onClose]);
    if (!open) return null;
    return (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-night/60 p-0 sm:items-center sm:p-6" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
            <div ref={ref} role="dialog" aria-modal="true" className={cn('max-h-[92vh] w-full overflow-y-auto rounded-t-xl bg-paper shadow-2xl sm:rounded-xl', wide ? 'sm:max-w-3xl' : 'sm:max-w-lg')}>
                <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-paper px-5 py-4">
                    <h3 className="font-display text-[20px]">{title}</h3>
                    <button type="button" onClick={onClose} className="btn btn-ghost btn-sm -mr-2" aria-label="Close">
                        <X className="size-4" />
                    </button>
                </div>
                <div className="p-5">{children}</div>
            </div>
        </div>
    );
}

export function Pagination<T>({ page }: { page: Paginated<T> }) {
    if (page.last_page <= 1) return null;
    const prev = page.links[0]?.url;
    const next = page.links[page.links.length - 1]?.url;
    return (
        <div className="flex items-center justify-between border-t border-line px-4 py-3 text-[13px] text-stone">
            <span className="tabular">
                {page.from}–{page.to} of {page.total.toLocaleString('id-ID')}
            </span>
            <div className="flex items-center gap-1">
                {prev ? (
                    <Link href={prev} preserveScroll className="btn btn-outline btn-sm" aria-label="Previous page">
                        <ChevronLeft className="size-4" />
                    </Link>
                ) : (
                    <span className="btn btn-outline btn-sm opacity-40"><ChevronLeft className="size-4" /></span>
                )}
                <span className="tabular px-2">
                    {page.current_page} / {page.last_page}
                </span>
                {next ? (
                    <Link href={next} preserveScroll className="btn btn-outline btn-sm" aria-label="Next page">
                        <ChevronRight className="size-4" />
                    </Link>
                ) : (
                    <span className="btn btn-outline btn-sm opacity-40"><ChevronRight className="size-4" /></span>
                )}
            </div>
        </div>
    );
}

export function Tabs({ items, active }: { items: { key: string; label: ReactNode; href: string }[]; active: string }) {
    return (
        <nav className="mb-5 flex gap-1 overflow-x-auto border-b border-line">
            {items.map((t) => (
                <Link key={t.key} href={t.href} preserveScroll
                    className={cn('-mb-px border-b-2 px-3.5 py-2.5 text-[14px] font-medium whitespace-nowrap transition-colors',
                        active === t.key ? 'border-brass text-ink' : 'border-transparent text-stone hover:text-ink')}>
                    {t.label}
                </Link>
            ))}
        </nav>
    );
}

export function Money({ value, className }: { value: number; className?: string }) {
    return <span className={cn('tabular font-mono', className)}>{'Rp' + Math.round(value).toLocaleString('id-ID')}</span>;
}

export function TierMark({ tier, className }: { tier: { name: string; slug: string; color?: string } | null | undefined; className?: string }) {
    if (!tier) return null;
    const style: Record<string, string> = {
        classic: 'border-stone/40 text-stone',
        silver: 'border-[#8d949a] text-[#5d656b]',
        gold: 'border-brass text-brass-deep',
        black: 'border-night bg-night text-brass-light',
    };
    return <span className={cn('inline-flex items-center rounded-sm border px-1.5 py-px text-[10.5px] font-bold tracking-[0.14em] uppercase', style[tier.slug] ?? style.classic, className)}>{tier.name}</span>;
}
