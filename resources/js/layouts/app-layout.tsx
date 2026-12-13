import RoleLayout from '@/layouts/role-layout';
import { type BreadcrumbItem } from '@/types';

/** Settings pages from the starter kit render inside the role's own chrome. */
export default function AppLayout({ children, breadcrumbs }: { children: React.ReactNode; breadcrumbs?: BreadcrumbItem[] }) {
    return <RoleLayout title={breadcrumbs?.[breadcrumbs.length - 1]?.title ?? 'Settings'}>{children}</RoleLayout>;
}
