import { cn } from '@/lib/utils';

export type FloorTone = 'free' | 'busy' | 'paused' | 'overdue' | 'blocked' | 'selected' | 'soon';

export interface FloorTable {
    id?: number;
    code: string;
    name: string;
    type: 'regular' | 'vip' | string;
    x: number;
    y: number;
    rotation: number;
}

const tone: Record<FloorTone, { felt: string; rail: string; text: string; dot: string }> = {
    free: { felt: '#1d5a40', rail: '#3b2a1b', text: '#f3ede1', dot: '#7fd1a1' },
    soon: { felt: '#1d5a40', rail: '#3b2a1b', text: '#f3ede1', dot: '#d6b981' },
    busy: { felt: '#123b2a', rail: '#b08d57', text: '#f3ede1', dot: '#d6b981' },
    paused: { felt: '#3a3424', rail: '#b7791f', text: '#f3ede1', dot: '#f0b44c' },
    overdue: { felt: '#4a1d17', rail: '#a3392b', text: '#f3ede1', dot: '#ff8a73' },
    blocked: { felt: '#2b2f2c', rail: '#4a4f4b', text: '#9aa19c', dot: '#6d6a60' },
    selected: { felt: '#b08d57', rail: '#f3ede1', text: '#0c100e', dot: '#0c100e' },
};

/** Dimensions in the 1000×640 floor coordinate space; (x, y) is the table centre. */
const size = (t: FloorTable) => {
    const [w, h] = t.type === 'vip' ? [176, 98] : [168, 92];
    return t.rotation === 90 ? [h, w] : [w, h];
};

export function FloorPlan({ tables, toneOf, caption, onSelect, selected, className, interactive = true }: {
    tables: FloorTable[];
    toneOf: (t: FloorTable) => FloorTone;
    caption?: (t: FloorTable) => string | null;
    onSelect?: (t: FloorTable) => void;
    selected?: string | null;
    className?: string;
    interactive?: boolean;
}) {
    return (
        <svg viewBox="0 0 1000 640" className={cn('h-auto w-full select-none', className)} role="img" aria-label="Venue floor plan">
            <defs>
                <pattern id="boards" width="40" height="40" patternUnits="userSpaceOnUse">
                    <rect width="40" height="40" fill="#151b18" />
                    <path d="M0 40 L40 0" stroke="#1b231f" strokeWidth="1" />
                </pattern>
            </defs>
            <rect width="1000" height="640" rx="14" fill="url(#boards)" />
            {/* VIP lounge walls */}
            <rect x="668" y="8" width="324" height="624" rx="10" fill="#1a1416" stroke="#3d2a2f" />
            {[214, 420].map((y) => <line key={y} x1="668" x2="992" y1={y} y2={y} stroke="#3d2a2f" />)}
            <text x="980" y="30" textAnchor="end" fill="#8a6a3a" fontSize="12" letterSpacing="3" fontFamily="Hanken Grotesk">VIP LOUNGE</text>
            <text x="22" y="34" fill="#55625b" fontSize="12" letterSpacing="3" fontFamily="Hanken Grotesk">MAIN HALL</text>
            <text x="22" y="620" fill="#55625b" fontSize="12" letterSpacing="3" fontFamily="Hanken Grotesk">ENTRANCE · BAR →</text>
            <rect x="440" y="600" width="210" height="26" rx="6" fill="#221c14" stroke="#3b2a1b" />
            <text x="545" y="618" textAnchor="middle" fill="#b08d57" fontSize="11" letterSpacing="2" fontFamily="Hanken Grotesk">BAR</text>

            {tables.map((t) => {
                const [w, h] = size(t);
                const st = tone[selected === t.code ? 'selected' : toneOf(t)];
                const cap = caption?.(t);
                const clickable = interactive && !!onSelect && toneOf(t) !== 'blocked';
                const pockets = [[0, 0], [w / 2, 0], [w, 0], [0, h], [w / 2, h], [w, h]];
                return (
                    <g key={t.code} transform={`translate(${t.x - w / 2} ${t.y - h / 2})`}
                        className={cn(clickable && 'cursor-pointer', 'transition-opacity')}
                        onClick={() => clickable && onSelect?.(t)}
                        onKeyDown={(e) => clickable && (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onSelect?.(t))}
                        tabIndex={clickable ? 0 : -1} role={clickable ? 'button' : undefined}
                        aria-label={`${t.name}${cap ? `, ${cap}` : ''}`}>
                        <rect x="-7" y="-7" width={w + 14} height={h + 14} rx="12" fill={st.rail} />
                        <rect width={w} height={h} rx="6" fill={st.felt} />
                        {pockets.map(([px, py], i) => <circle key={i} cx={px} cy={py} r="5" fill="#0a0d0b" />)}
                        <text x={w / 2} y={h / 2 - (cap ? 4 : -5)} textAnchor="middle" fill={st.text} fontSize="19" fontWeight="600" fontFamily="Fraunces, Georgia, serif">{t.code}</text>
                        {cap && <text x={w / 2} y={h / 2 + 16} textAnchor="middle" fill={st.text} fillOpacity=".85" fontSize="11.5" fontFamily="JetBrains Mono, monospace">{cap}</text>}
                        <circle cx={w - 12} cy={12} r="4" fill={st.dot} />
                    </g>
                );
            })}
        </svg>
    );
}

export function FloorLegend({ items }: { items: { tone: FloorTone; label: string }[] }) {
    return (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12.5px] text-stone">
            {items.map((i) => (
                <span key={i.tone} className="inline-flex items-center gap-1.5">
                    <span className="size-3 rounded-[3px] border-2" style={{ background: tone[i.tone].felt, borderColor: tone[i.tone].rail }} />
                    {i.label}
                </span>
            ))}
        </div>
    );
}
