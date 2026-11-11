import { redirect } from 'next/navigation';
import { listOpenSessions } from '@/lib/db/queries';
import { getCurrentUserWithRoles, hasAnyRole } from '@/lib/rbac';
import { ScanStation } from '@/components/attendance/scan-station';

export const instant = false;

export default async function AttendanceScanPage() {
    const user = await getCurrentUserWithRoles();
    if (!user) redirect('/login');
    // Halaman operator; action server tetap memeriksa role secara independen.
    if (!hasAnyRole(user.roles, ['ADMIN', 'CLASS_MANAGER'])) redirect('/dashboard');

    const sessions = await listOpenSessions();
    const options = sessions.map((s) => ({
        id: s.id,
        label: `${s.class.name} (${s.class.division.name}) - ${s.topic} [${s.sessionDate}]`,
    }));

    return (
        <div className="grid gap-5">
            <div>
                <h1 className="font-heading text-xl font-semibold tracking-tight">
                    Stasiun Scan Absensi
                </h1>
                <p className="text-sm text-muted-foreground">
                    Pilih sesi kelas yang aktif, lalu arahkan kamera ke QR Code atau Barcode Code 128 milik anggota.
                </p>
            </div>
            <ScanStation sessions={options} />
        </div>
    );
}
