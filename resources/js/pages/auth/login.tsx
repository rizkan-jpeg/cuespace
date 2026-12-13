import { Head, Link, useForm } from '@inertiajs/react';
import { LoaderCircle } from 'lucide-react';
import { FormEventHandler } from 'react';
import { Field } from '@/components/cue/ui';
import AuthLayout from '@/layouts/auth-layout';

const demoAccounts = [
    { role: 'Owner', email: 'owner@cuespace.test', note: 'Executive dashboard & reports' },
    { role: 'Admin', email: 'admin@cuespace.test', note: 'Tables, rates, stock, tournaments' },
    { role: 'Cashier', email: 'cashier@cuespace.test', note: 'POS floor, sessions, checkout' },
    { role: 'Member', email: 'member@cuespace.test', note: 'Bookings, orders, points' },
];

export default function Login({ status, canResetPassword, demo }: { status?: string; canResetPassword: boolean; demo?: boolean }) {
    const { data, setData, post, processing, errors, reset } = useForm({ email: '', password: '', remember: false as boolean });

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        post(route('login'), { onFinish: () => reset('password') });
    };

    return (
        <AuthLayout title="Welcome back" description="Sign in to book tables, run the floor or check the numbers.">
            <Head title="Sign in" />
            {status && <div className="mb-5 rounded-md border border-ok/30 bg-ok/10 px-4 py-3 text-[14px] text-ok">{status}</div>}
            <form className="space-y-5" onSubmit={submit}>
                <Field label="Email" error={errors.email}>
                    <input className="input" name="email" type="email" required autoFocus autoComplete="email" value={data.email} onChange={(e) => setData('email', e.target.value)} placeholder="you@example.com" />
                </Field>
                <Field label="Password" error={errors.password}>
                    <input className="input" name="password" type="password" required autoComplete="current-password" value={data.password} onChange={(e) => setData('password', e.target.value)} />
                </Field>
                <div className="flex items-center justify-between text-[13.5px]">
                    <label className="inline-flex items-center gap-2 text-ink-soft">
                        <input type="checkbox" className="size-4 accent-[#123b2a]" checked={data.remember} onChange={(e) => setData('remember', e.target.checked)} /> Keep me signed in
                    </label>
                    {canResetPassword && <Link href={route('password.request')} className="font-semibold text-felt hover:underline">Forgot password?</Link>}
                </div>
                <button type="submit" className="btn btn-primary btn-lg w-full" disabled={processing}>
                    {processing && <LoaderCircle className="size-4 animate-spin" />} Sign in
                </button>
            </form>
            <p className="mt-6 text-center text-[14px] text-stone">
                New here? <Link href={route('register')} className="font-semibold text-felt hover:underline">Create a free membership</Link>
            </p>

            {demo && (
                <div className="mt-10 rounded-lg border border-dashed border-brass/60 bg-cream/60 p-4">
                    <p className="eyebrow-gold">Demo accounts · synthetic data</p>
                    <p className="mt-1 text-[12.5px] text-stone">Every demo account uses the password <code className="rounded bg-white px-1 font-mono">password</code>. Click one to fill the form.</p>
                    <div className="mt-3 grid grid-cols-2 gap-2">
                        {demoAccounts.map((a) => (
                            <button key={a.email} type="button" onClick={() => setData({ ...data, email: a.email, password: 'password' })}
                                className="rounded-md border border-line bg-white px-3 py-2 text-left transition-colors hover:border-brass">
                                <span className="block text-[13px] font-semibold">{a.role}</span>
                                <span className="block truncate text-[11.5px] text-stone">{a.note}</span>
                            </button>
                        ))}
                    </div>
                </div>
            )}
        </AuthLayout>
    );
}
