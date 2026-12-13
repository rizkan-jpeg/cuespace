import { Link } from '@inertiajs/react';
import { cn } from '@/lib/utils';

export function CueMark({ className }: { className?: string }) {
    return (
        <svg viewBox="0 0 40 40" className={cn('size-8', className)} aria-hidden="true">
            <circle cx="20" cy="20" r="19" fill="none" stroke="currentColor" strokeOpacity=".35" />
            <circle cx="20" cy="20" r="13" fill="#f3ede1" />
            <circle cx="20" cy="20" r="6.2" fill="#0c100e" />
            <path d="M3 37 L15 25" stroke="#b08d57" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
    );
}

export function Logo({ dark = true, href = '/', className }: { dark?: boolean; href?: string; className?: string }) {
    return (
        <Link href={href} className={cn('inline-flex items-center gap-2.5', dark ? 'text-cream' : 'text-ink', className)}>
            <CueMark />
            <span className="leading-none">
                <span className="font-display block text-[19px] font-semibold tracking-tight">CueSpace</span>
                <span className={cn('mt-0.5 block text-[9.5px] font-semibold tracking-[0.28em] uppercase', dark ? 'text-brass' : 'text-brass-deep')}>Billiard · Social Club</span>
            </span>
        </Link>
    );
}
