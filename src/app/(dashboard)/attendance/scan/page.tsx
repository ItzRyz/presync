import { redirect } from 'next/navigation';
import { listOpenSessions } from '@/lib/db/queries';
import { getCurrentUserWithRoles, hasAnyRole } from '@/lib/rbac';
import { ScanStation } from '@/components/attendance/scan-station';

export default async function AttendanceScanPage() {
    const user = await getCurrentUserWithRoles();
    if (!user) redirect('/login');
    // Halaman operator; action server tetap memeriksa role secara independen.
    if (!hasAnyRole(user.roles, ['ADMIN', 'CLASS_MANAGER'])) redirect('/dashboard');

    const sessions = await listOpenSessions();
    const options = sessions.map((s) => ({
        id: s.id,
        label: `${s.class.name} · ${s.topic} (${s.sessionDate})`,
    }));

    return (
        <div className="grid gap-4">
            <div>
                <h1 className="text-lg font-semibold">Scan Absensi</h1>
                <p className="text-sm text-muted-foreground">Mendukung QR Code dan Barcode Code 128.</p>
            </div>
            <ScanStation sessions={options} />
        </div>
    );
}
