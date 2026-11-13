import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { listOpenSessions } from '@/lib/db/queries';
import { getCurrentUserWithRoles, hasAnyRole } from '@/lib/rbac';
import { ScanStation } from '@/components/attendance/scan-station';

export const instant = false;

export default async function ClassesScanPage({
    searchParams,
}: {
    searchParams: Promise<{ sessionId?: string }>;
}) {
    await connection();
    const user = await getCurrentUserWithRoles();
    if (!user) redirect('/login');
    if (!hasAnyRole(user.roles, ['ADMIN', 'CLASS_MANAGER'])) redirect('/classes');

    const { sessionId } = await searchParams;
    const sessions = await listOpenSessions();
    const options = sessions.map((s) => ({
        id: s.id,
        label: `${s.class.name} (${s.class.division.name}) - ${s.topic} [${s.sessionDate}]`,
    }));

    return (
        <div className="grid gap-5">
            <div>
                <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground">
                    Stasiun Scan Absensi
                </h1>
                <p className="mt-0.5 text-xs text-muted-foreground">
                    Pilih sesi kelas yang aktif, lalu arahkan kamera ke QR Code atau Barcode Code 128 milik anggota.
                </p>
            </div>
            <ScanStation sessions={options} initialSessionId={sessionId} />
        </div>
    );
}

