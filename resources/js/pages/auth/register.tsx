import { Head, Link, useForm } from '@inertiajs/react';
import { LoaderCircle } from 'lucide-react';
import { FormEventHandler } from 'react';
import { Field } from '@/components/cue/ui';
import AuthLayout from '@/layouts/auth-layout';

export default function Register() {
    const { data, setData, post, processing, errors, reset } = useForm({ name: '', email: '', phone: '', password: '', password_confirmation: '' });

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        post(route('register'), { onFinish: () => reset('password', 'password_confirmation') });
    };

    return (
        <AuthLayout title="Become a member" description="Free to join. Book tables online, earn points on every visit and enter tournaments.">
            <Head title="Join" />
            <form className="space-y-4" onSubmit={submit}>
                <Field label="Full name" error={errors.name}>
                    <input className="input" name="name" required autoFocus autoComplete="name" value={data.name} onChange={(e) => setData('name', e.target.value)} />
                </Field>
                <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Email" error={errors.email}>
                        <input className="input" name="email" type="email" required autoComplete="email" value={data.email} onChange={(e) => setData('email', e.target.value)} />
                    </Field>
                    <Field label="Phone (optional)" error={errors.phone}>
                        <input className="input" name="phone" type="tel" autoComplete="tel" value={data.phone} onChange={(e) => setData('phone', e.target.value)} placeholder="0812 …" />
                    </Field>
                </div>
                <Field label="Password" error={errors.password} hint="At least 8 characters.">
                    <input className="input" name="password" type="password" required autoComplete="new-password" value={data.password} onChange={(e) => setData('password', e.target.value)} />
                </Field>
                <Field label="Confirm password" error={errors.password_confirmation}>
                    <input className="input" name="password_confirmation" type="password" required autoComplete="new-password" value={data.password_confirmation} onChange={(e) => setData('password_confirmation', e.target.value)} />
                </Field>
                <button type="submit" className="btn btn-primary btn-lg mt-2 w-full" disabled={processing}>
                    {processing && <LoaderCircle className="size-4 animate-spin" />} Create membership
                </button>
            </form>
            <p className="mt-6 text-center text-[14px] text-stone">
                Already a member? <Link href={route('login')} className="font-semibold text-felt hover:underline">Sign in</Link>
            </p>
        </AuthLayout>
    );
}
