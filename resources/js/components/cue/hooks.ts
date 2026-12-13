import { useEffect, useState } from 'react';

/** Re-render every `ms` (default 1s). Used by live session clocks. */
export function useNow(ms = 1000) {
    const [now, setNow] = useState(() => Date.now());
    useEffect(() => {
        const id = setInterval(() => setNow(Date.now()), ms);
        return () => clearInterval(id);
    }, [ms]);
    return now;
}

/** Seconds of play for a live session, excluding pauses (mirrors PlaySession::playedSeconds on the server). */
/** True when the visitor asked the OS for reduced motion; charts and pulses skip their animation. */
export function useReducedMotion() {
    const query = '(prefers-reduced-motion: reduce)';
    const [reduced, setReduced] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches);
    useEffect(() => {
        const m = window.matchMedia(query);
        const on = () => setReduced(m.matches);
        m.addEventListener('change', on);
        return () => m.removeEventListener('change', on);
    }, []);
    return reduced;
}

/** Real time on the cloth (excluding pauses). Billing may round this up to the minimum; the clock never does. */
export function playedSeconds(s: { started_at: string; paused_at: string | null; paused_seconds: number; status: string; ended_at?: string | null }, now: number) {
    const end = s.ended_at ? new Date(s.ended_at).getTime() : s.status === 'paused' && s.paused_at ? new Date(s.paused_at).getTime() : now;
    return Math.max(0, (end - new Date(s.started_at).getTime()) / 1000 - s.paused_seconds);
}

export function csrf(): string {
    return decodeURIComponent(document.cookie.split('; ').find((c) => c.startsWith('XSRF-TOKEN='))?.split('=')[1] ?? '');
}

export async function postJson<T>(url: string, body: unknown): Promise<T> {
    const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-XSRF-TOKEN': csrf(), 'X-Requested-With': 'XMLHttpRequest' },
        credentials: 'same-origin',
        body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error(data.message ?? 'Request failed'), { errors: data.errors ?? {} });
    return data as T;
}

export async function getJson<T>(url: string): Promise<T> {
    const res = await fetch(url, { headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' }, credentials: 'same-origin' });
    if (!res.ok) throw new Error('Request failed');
    return res.json();
}
