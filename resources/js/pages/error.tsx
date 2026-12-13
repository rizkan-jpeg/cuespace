import { Head, Link } from '@inertiajs/react';
import { CueMark } from '@/components/cue/brand';

const copy: Record<number, [string, string]> = {
    403: ['Members only', "This part of the club isn't open to your account."],
    404: ['Off the table', "We couldn't find that page. It may have moved or never existed."],
    419: ['Session expired', 'Please refresh the page and try again.'],
    500: ['Miscue', 'Something went wrong on our side. The team has been notified.'],
    503: ['Resurfacing the cloth', "We're down for maintenance and will be back shortly."],
};

export default function ErrorPage({ status, message }: { status: number; message?: string | null }) {
    const [title, body] = copy[status] ?? copy[500];
    return (
        <div className="felt-texture grid min-h-screen place-items-center px-6 text-cream">
            <Head title={title} />
            <div className="max-w-md text-center">
                <CueMark className="mx-auto size-14" />
                <p className="eyebrow-gold mt-6">Error {status}</p>
                <h1 className="mt-2 font-display text-[44px] leading-tight">{title}</h1>
                <p className="mt-3 text-[15px] text-cream/75">{message || body}</p>
                <div className="mt-8 flex justify-center gap-2">
                    <Link href="/dashboard" className="btn btn-gold">Go to my dashboard</Link>
                    <Link href="/" className="btn btn-dark-outline">Home</Link>
                </div>
            </div>
        </div>
    );
}
