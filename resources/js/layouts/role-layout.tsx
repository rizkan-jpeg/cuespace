import { usePage } from '@inertiajs/react';
import { ReactNode } from 'react';
import MemberLayout from '@/layouts/member-layout';
import PublicLayout from '@/layouts/public-layout';
import StaffLayout from '@/layouts/staff-layout';
import type { SharedData } from '@/types';

/** Picks the right chrome for pages shared between roles (notifications, invoices, tournaments). */
export default function RoleLayout({ title, children }: { title: string; children: ReactNode }) {
    const { auth } = usePage<SharedData>().props;
    if (!auth.user) {
        return (
            <PublicLayout title={title}>
                <div className="bg-paper text-ink"><div className="mx-auto max-w-[1180px] px-5 py-10 md:px-8">{children}</div></div>
            </PublicLayout>
        );
    }
    if (auth.user.role === 'customer') return <MemberLayout title={title}>{children}</MemberLayout>;
    return <StaffLayout title={title}>{children}</StaffLayout>;
}
