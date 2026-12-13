import { Search, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { getJson } from '@/components/cue/hooks';

export interface FoundCustomer { id: number; name: string; email: string; tier: string | null; points: number }

export function CustomerSearch({ value, onChange }: { value: FoundCustomer | null; onChange: (c: FoundCustomer | null) => void }) {
    const [q, setQ] = useState('');
    const [results, setResults] = useState<FoundCustomer[]>([]);
    useEffect(() => {
        if (q.trim().length < 2) { setResults([]); return; }
        const t = setTimeout(() => getJson<FoundCustomer[]>(route('pos.lookup.customers', { q })).then(setResults).catch(() => setResults([])), 220);
        return () => clearTimeout(t);
    }, [q]);
    if (value) {
        return (
            <div className="flex items-center justify-between rounded-md border border-brass bg-brass/5 px-3 py-2">
                <div><p className="text-[14px] font-semibold">{value.name}</p><p className="text-[12px] text-stone">{value.tier} · {value.points.toLocaleString('id-ID')} pts · {value.email}</p></div>
                <button type="button" className="text-stone hover:text-ink" onClick={() => onChange(null)} aria-label="Clear member"><X className="size-4" /></button>
            </div>
        );
    }
    return (
        <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-stone" />
            <input className="input pl-9" placeholder="Find member by name, email or phone" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Find member" />
            {results.length > 0 && (
                <ul className="absolute z-20 mt-1 w-full overflow-hidden rounded-md border border-line bg-white shadow-lg">
                    {results.map((r) => (
                        <li key={r.id}>
                            <button type="button" className="block w-full px-3 py-2 text-left hover:bg-paper" onClick={() => { onChange(r); setQ(''); setResults([]); }}>
                                <span className="text-[14px] font-semibold">{r.name}</span> <span className="text-[12px] text-stone">· {r.tier} · {r.email}</span>
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}
