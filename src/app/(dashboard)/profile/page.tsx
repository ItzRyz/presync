import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { getCurrentUserWithRoles } from '@/lib/rbac';
import { MemberCard } from '@/components/attendance/member-card';
import { ProfileClient } from '@/components/profile/profile-client';
import { Card } from '@/components/ui/card';

export const instant = false;

export default async function ProfilePage() {
    await connection();
    const user = await getCurrentUserWithRoles();
    if (!user) redirect('/login');

    return (
        <div className="grid gap-6">
            <div>
                <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground">
                    Profil &amp; Keamanan Akun
                </h1>
                <p className="mt-0.5 text-xs text-muted-foreground">
                    Kelola informasi profil keanggotaan ISC Anda, ubah password, dan akses kartu kredensial digital.
                </p>
            </div>

            <div className="grid items-start gap-6 lg:grid-cols-12">
                <div className="lg:col-span-7">
                    <ProfileClient
                        fullName={user.fullName}
                        email={user.email}
                        barcodeId={user.barcodeId}
                        batch={user.batch}
                        divisionName={user.division?.name ?? null}
                        roles={user.roles}
                    />
                </div>

                <div className="grid gap-6 lg:col-span-5">
                    <Card className="glass-card p-5">
                        <div className="mb-4 flex items-center justify-between">
                            <div>
                                <h2 className="text-sm font-semibold text-foreground">
                                    Kartu Kredensial Digital
                                </h2>
                                <p className="text-xs text-muted-foreground">
                                    Siap dipindai untuk presensi sesi kelas.
                                </p>
                            </div>
                        </div>
                        <MemberCard
                            fullName={user.fullName}
                            email={user.email}
                            barcodeId={user.barcodeId}
                            divisionName={user.division?.name ?? null}
                            roles={user.roles}
                        />
                    </Card>
                </div>
            </div>
        </div>
    );
}
