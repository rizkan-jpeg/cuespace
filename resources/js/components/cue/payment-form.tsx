import { Plus, Trash2 } from 'lucide-react';
import { rupiah } from '@/lib/format';

export interface PaymentLine {
    method: string;
    amount: number;
    tendered?: number | null;
    payer_label?: string;
}

/** Split-bill editor: any mix of methods; cash lines take a tendered amount and show change. Sum must equal the amount due. */
export function PaymentForm({ due, lines, setLines, methods, errors }: {
    due: number;
    lines: PaymentLine[];
    setLines: (l: PaymentLine[]) => void;
    methods: Record<string, string>;
    errors?: Record<string, string>;
}) {
    const sum = lines.reduce((s, l) => s + (Number(l.amount) || 0), 0);
    const remaining = due - sum;
    const update = (i: number, patch: Partial<PaymentLine>) => setLines(lines.map((l, j) => (j === i ? { ...l, ...patch } : l)));
    const splitEvenly = (n: number) => {
        const base = Math.floor(due / n / 500) * 500;
        setLines(Array.from({ length: n }, (_, i) => ({ method: lines[i]?.method ?? 'qris_sim', amount: i === n - 1 ? due - base * (n - 1) : base, payer_label: `Guest ${i + 1}` })));
    };
    const errorText = errors && Object.entries(errors).filter(([k]) => k.startsWith('payments')).map(([, v]) => v)[0];

    return (
        <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-1.5 text-[12.5px]">
                <span className="text-stone">Split:</span>
                {[1, 2, 3, 4].map((n) => (
                    <button key={n} type="button" onClick={() => splitEvenly(n)} className="rounded-full border border-line bg-white px-2.5 py-0.5 font-semibold hover:border-brass">
                        {n === 1 ? 'Single' : `${n} ways`}
                    </button>
                ))}
            </div>
            {lines.map((l, i) => (
                <div key={i} className="rounded-lg border border-line bg-white p-3">
                    <div className="grid grid-cols-[1fr_1fr_auto] gap-2">
                        <select className="input" value={l.method} onChange={(e) => update(i, { method: e.target.value, tendered: e.target.value === 'cash' ? l.amount : null })} aria-label="Payment method">
                            {Object.entries(methods).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                        </select>
                        <input className="input tabular font-mono" type="number" min={0} step={500} value={l.amount || ''} onChange={(e) => update(i, { amount: Number(e.target.value) })} aria-label="Amount" />
                        <button type="button" className="btn btn-ghost btn-sm h-10" disabled={lines.length === 1} onClick={() => setLines(lines.filter((_, j) => j !== i))} aria-label="Remove payment line"><Trash2 className="size-4" /></button>
                    </div>
                    <div className="mt-2 grid grid-cols-2 gap-2">
                        <input className="input h-9 text-[13px]" placeholder="Payer (optional)" value={l.payer_label ?? ''} onChange={(e) => update(i, { payer_label: e.target.value })} aria-label="Payer label" />
                        {l.method === 'cash' && (
                            <div className="flex items-center gap-2">
                                <input className="input tabular h-9 font-mono text-[13px]" type="number" min={0} step={1000} placeholder="Tendered" value={l.tendered ?? ''} onChange={(e) => update(i, { tendered: Number(e.target.value) })} aria-label="Cash tendered" />
                                {(l.tendered ?? 0) > l.amount && <span className="tabular shrink-0 font-mono text-[12px] text-ok">change {rupiah((l.tendered ?? 0) - l.amount)}</span>}
                            </div>
                        )}
                    </div>
                </div>
            ))}
            <div className="flex items-center justify-between">
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setLines([...lines, { method: 'cash', amount: Math.max(0, remaining), tendered: Math.max(0, remaining) }])} disabled={lines.length >= 6}>
                    <Plus className="size-3.5" /> Add payment
                </button>
                <p className={`tabular font-mono text-[13px] ${remaining === 0 ? 'text-ok' : 'text-danger'}`}>
                    {remaining === 0 ? 'Balanced' : remaining > 0 ? `${rupiah(remaining)} left` : `${rupiah(-remaining)} over`}
                </p>
            </div>
            {errorText && <p className="text-[13px] text-danger">{errorText}</p>}
        </div>
    );
}

export function BillSummary({ bill, dark }: { bill: { table_amount: number; fnb_amount: number; other_amount?: number; member_discount: number; promo_discount: number; tax_amount: number; prepaid_credit: number; total: number }; dark?: boolean }) {
    const row = (label: string, v: number, neg = false) => v !== 0 && (
        <div className="flex justify-between"><span className={dark ? 'text-cream/65' : 'text-stone'}>{label}</span><span className="tabular font-mono">{neg ? '−' : ''}{rupiah(v)}</span></div>
    );
    return (
        <div className="space-y-1.5 text-[14px]">
            {row('Table time', bill.table_amount)}
            {row('Food & drinks', bill.fnb_amount)}
            {row('Other', bill.other_amount ?? 0)}
            {row('Member discount', bill.member_discount, true)}
            {row('Promo', bill.promo_discount, true)}
            {row('PB1 10% (simulated)', bill.tax_amount)}
            {row('Booking deposit', bill.prepaid_credit, true)}
            <div className={`mt-2 flex items-baseline justify-between border-t pt-3 ${dark ? 'border-line-dark' : 'border-line'}`}>
                <span className="font-semibold">Total due</span>
                <span className="tabular font-mono text-[22px] font-semibold">{rupiah(bill.total)}</span>
            </div>
        </div>
    );
}
