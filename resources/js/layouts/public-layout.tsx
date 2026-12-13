import { Head, Link, usePage } from '@inertiajs/react';
import { ReactNode } from 'react';
import { Logo } from '@/components/cue/brand';
import { FlashToaster } from '@/components/cue/chrome';
import type { SharedData } from '@/types';

/** `overlay` floats the header over a dark hero (landing page); other pages get a solid bar. */
export default function PublicLayout({ title, children, overlay = false }: { title?: string; children: ReactNode; overlay?: boolean }) {
    const { auth } = usePage<SharedData>().props;
    return (
        <div className="min-h-screen bg-night text-cream">
            <Head title={title ?? ''} />
            <header className={overlay ? 'absolute inset-x-0 top-0 z-30' : 'relative z-30 border-b border-line-dark bg-night'}>
                <div className="mx-auto flex h-20 max-w-[1240px] items-center gap-8 px-5 md:px-8">
                    <Logo />
                    <nav className="hidden items-center gap-6 text-[14px] text-cream/75 md:flex">
                        <a href="/#floor" className="hover:text-cream">The floor</a>
                        <a href="/#rates" className="hover:text-cream">Rates</a>
                        <a href="/#membership" className="hover:text-cream">Membership</a>
                        <Link href="/tournaments" className="hover:text-cream">Tournaments</Link>
                    </nav>
                    <div className="ml-auto flex items-center gap-2">
                        {auth.user ? (
                            <Link href="/dashboard" className="btn btn-gold btn-sm">Open dashboard</Link>
                        ) : (
                            <>
                                <Link href={route('login')} className="btn btn-sm text-cream/85 hover:text-cream">Sign in</Link>
                                <Link href={route('register')} className="btn btn-gold btn-sm">Become a member</Link>
                            </>
                        )}
                    </div>
                </div>
            </header>
            {children}
            <footer className="border-t border-line-dark bg-night">
                <div className="mx-auto grid max-w-[1240px] gap-8 px-5 py-12 md:grid-cols-[1.4fr_1fr_1fr] md:px-8">
                    <div>
                        <Logo />
                        <p className="mt-4 max-w-sm text-[13.5px] leading-relaxed text-cream/55">
                            CueSpace is a fictional venue built as an independent portfolio project. All members, bookings and payments shown here are synthetic and simulated.
                        </p>
                    </div>
                    <div className="text-[13.5px] text-cream/65">
                        <p className="eyebrow-gold mb-3">Hours</p>
                        <p>Every day · 10:00 – 24:00</p>
                        <p className="mt-1">Last booking starts 23:00</p>
                    </div>
                    <div className="text-[13.5px] text-cream/65">
                        <p className="eyebrow-gold mb-3">Club</p>
                        <p><Link href="/tournaments" className="hover:text-cream">Tournaments</Link></p>
                        <p className="mt-1"><Link href={route('register')} className="hover:text-cream">Membership</Link></p>
                        <p className="mt-1"><Link href={route('login')} className="hover:text-cream">Staff sign-in</Link></p>
                    </div>
                </div>
            </footer>
            <FlashToaster />
        </div>
    );
}
