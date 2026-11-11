import { redirect } from 'next/navigation';
import { getCurrentUserWithRoles } from '@/lib/rbac';
import { MemberCard } from '@/components/attendance/member-card';

export default async function DashboardPage() {
    const user = await getCurrentUserWithRoles();
    if (!user) redirect('/login');

    return (
        <div className="grid gap-4">
            <div>
                <h1 className="text-lg font-semibold">Kartu Anggota</h1>
                <p className="text-sm text-muted-foreground">Tunjukkan kartu ini ke pengelola kelas saat absensi.</p>
            </div>
            <MemberCard
                fullName={user.fullName}
                email={user.email}
                barcodeId={user.barcodeId}
                divisionName={user.division?.name ?? null}
                roles={user.roles}
            />
        </div>
    );
}
