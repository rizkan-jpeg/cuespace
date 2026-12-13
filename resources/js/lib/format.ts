const TZ = 'Asia/Jakarta';

export const rupiah = (v: number | null | undefined, opts: { sign?: boolean } = {}) => {
    const n = Math.round(v ?? 0);
    const s = 'Rp' + Math.abs(n).toLocaleString('id-ID');
    return n < 0 ? `−${s}` : opts.sign && n > 0 ? `+${s}` : s;
};

/** Compact money for chart axes: Rp1,2 jt / Rp850 rb */
export const rupiahShort = (v: number) => {
    if (Math.abs(v) >= 1_000_000_000) return `Rp${(v / 1_000_000_000).toLocaleString('id-ID', { maximumFractionDigits: 1 })} M`;
    if (Math.abs(v) >= 1_000_000) return `Rp${(v / 1_000_000).toLocaleString('id-ID', { maximumFractionDigits: 1 })} jt`;
    if (Math.abs(v) >= 1_000) return `Rp${Math.round(v / 1_000).toLocaleString('id-ID')} rb`;
    return `Rp${v}`;
};

const fmt = (iso: string | null | undefined, o: Intl.DateTimeFormatOptions) =>
    iso ? new Intl.DateTimeFormat('en-GB', { timeZone: TZ, ...o }).format(new Date(iso)) : '—';

export const time = (iso?: string | null) => fmt(iso, { hour: '2-digit', minute: '2-digit', hour12: false });
export const date = (iso?: string | null) => fmt(iso, { day: 'numeric', month: 'short', year: 'numeric' });
export const dateShort = (iso?: string | null) => fmt(iso, { weekday: 'short', day: 'numeric', month: 'short' });
export const dateTime = (iso?: string | null) => fmt(iso, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false });
export const dayLong = (iso?: string | null) => fmt(iso, { weekday: 'long', day: 'numeric', month: 'long' });

export const minutes = (m: number) => {
    const h = Math.floor(m / 60);
    const r = Math.round(m % 60);
    return h ? (r ? `${h}h ${r}m` : `${h}h`) : `${r}m`;
};

export const clock = (seconds: number) => {
    const s = Math.max(0, Math.floor(seconds));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};

export const relative = (iso: string) => {
    const diff = (Date.now() - new Date(iso).getTime()) / 1000;
    const abs = Math.abs(diff);
    const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
    if (abs < 60) return 'just now';
    if (abs < 3600) return rtf.format(-Math.round(diff / 60), 'minute');
    if (abs < 86400) return rtf.format(-Math.round(diff / 3600), 'hour');
    if (abs < 86400 * 7) return rtf.format(-Math.round(diff / 86400), 'day');
    return date(iso);
};

export const pct = (v: number | null | undefined, digits = 1) => (v === null || v === undefined ? '—' : `${v.toFixed(digits)}%`);

export const label = (s: string) => s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

/** Local "YYYY-MM-DDTHH:mm" in venue time for a date + "HH:mm" (Jakarta is UTC+7, no DST). */
export const venueIso = (day: string, hhmm: string) => `${day}T${hhmm}:00+07:00`;

export const todayInVenue = () => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date());
