import { Head } from '@inertiajs/react';
import { ReactNode } from 'react';
import { Logo } from '@/components/cue/brand';
import { FlashToaster } from '@/components/cue/chrome';

export default function AuthLayout({ children, title, description }: { children: ReactNode; title: string; description?: string }) {
    return (
        <div className="grid min-h-screen bg-paper lg:grid-cols-[1fr_minmax(480px,560px)]">
            <Head title={title} />
            <aside className="felt-texture relative hidden overflow-hidden lg:block">
                <div className="absolute inset-0 bg-gradient-to-t from-night via-night/30 to-night/60" />
                <div className="relative flex h-full flex-col justify-between p-12">
                    <Logo />
                    <div className="max-w-md">
                        <svg viewBox="0 0 200 200" className="mb-10 size-40 opacity-90" aria-hidden="true">
                            {[[100, 60], [82, 91], [118, 91], [64, 122], [100, 122], [136, 122]].map(([x, y], i) => (
                                <circle key={i} cx={x} cy={y} r="17" fill={['#f3ede1', '#b08d57', '#6b2737', '#0c100e', '#1d5a40', '#d6b981'][i]} stroke="#0c100e" strokeOpacity=".4" />
                            ))}
                        </svg>
                        <p className="font-display text-[34px] leading-tight text-cream">“The table is the same for everyone. What you bring to it isn't.”</p>
                        <p className="mt-4 text-[13px] tracking-[0.2em] text-brass uppercase">House rule no. 1</p>
                    </div>
                </div>
            </aside>
            <main className="flex flex-col justify-center px-6 py-12 sm:px-12">
                <div className="mb-10 lg:hidden"><Logo dark={false} /></div>
                <div className="mx-auto w-full max-w-[400px]">
                    <h1 className="font-display text-[32px] leading-tight">{title}</h1>
                    {description && <p className="mt-2 text-[14.5px] text-stone">{description}</p>}
                    <div className="mt-8">{children}</div>
                </div>
            </main>
            <FlashToaster />
        </div>
    );
}
