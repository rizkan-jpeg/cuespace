import { RangePicker } from '@/components/cue/range-picker';
import { PageHeader, Panel } from '@/components/cue/ui';
import StaffLayout from '@/layouts/staff-layout';
import { dateShort } from '@/lib/format';
import { StaffTable } from '@/components/cue/staff-table';

export default function OwnerStaff({ range, staff }: { range: { preset: string; from: string; to: string }; staff: Parameters<typeof StaffTable>[0]['rows'] }) {
    return (
        <StaffLayout title="Staff performance">
            <PageHeader eyebrow={`${dateShort(range.from)} – ${dateShort(range.to)}`} title="Staff performance" description="Takings are invoices the person closed. Hours come from closed shifts; variance is counted minus expected cash." />
            <div className="mb-6"><RangePicker path="/owner/staff" range={range} /></div>
            <Panel padded={false}><StaffTable rows={staff} /></Panel>
        </StaffLayout>
    );
}
