import { router } from '@inertiajs/react';
import { useState } from 'react';
import { cn } from '@/lib/utils';

export function RangePicker({ path, range }: { path: string; range: { preset: string; from: string; to: string } }) {
    const [from, setFrom] = useState(range.from);
    const [to, setTo] = useState(range.to);
    const go = (q: Record<string, string>) => router.get(path, q, { preserveScroll: true });
    return (
        <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-md border border-line bg-white p-0.5 text-[13px]">
                {[['7d', '7 days'], ['30d', '30 days'], ['90d', '90 days'], ['mtd', 'Month to date']].map(([k, v]) => (
                    <button key={k} type="button" onClick={() => go({ preset: k })} className={cn('rounded px-3 py-1.5 font-semibold', range.preset === k ? 'bg-felt text-cream' : 'text-stone hover:text-ink')}>{v}</button>
                ))}
            </div>
            <form className="flex items-center gap-1.5" onSubmit={(e) => { e.preventDefault(); go({ preset: 'custom', from, to }); }}>
                <input className="input h-9 w-auto text-[13px]" type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} aria-label="From" />
                <span className="text-stone">–</span>
                <input className="input h-9 w-auto text-[13px]" type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} aria-label="To" />
                <button className={cn('btn btn-sm h-9', range.preset === 'custom' ? 'btn-primary' : 'btn-outline')}>Apply</button>
            </form>
        </div>
    );
}
