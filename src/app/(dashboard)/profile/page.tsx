import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { getCurrentUserWithRoles } from '@/lib/rbac';
import { getActiveSemester } from '@/lib/db/queries/semesters';
import { findPhotoVersion } from '@/server/services/photos';
import { MemberPhoto } from '@/components/member-photo';
import { MemberCard } from '@/components/attendance/member-card';
import { ProfileClient } from '@/components/profile/profile-client';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';

export const instant = false;

export default async function ProfilePage() {
    await connection();
    const [user, activeSemester] = await Promise.all([
        getCurrentUserWithRoles(),
        getActiveSemester(),
    ]);
    if (!user) redirect('/login');
    const photoVersion = await findPhotoVersion(user.id);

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
                    <ProfileClient />
                </div>

                <div className="grid gap-6 lg:col-span-5">
                    <Card className="glass-card p-5">
                        <div className="flex items-start justify-between gap-3">
                            <MemberPhoto
                                userId={user.id}
                                fullName={user.fullName}
                                version={photoVersion}
                                className="size-16 text-lg"
                            />
                            <div className="flex-1">
                                <h2 className="text-sm font-semibold text-foreground">
                                    Kartu Kredensial Digital
                                </h2>
                                <p className="text-xs text-muted-foreground">
                                    Siap dipindai untuk presensi sesi kelas.
                                    {photoVersion === null && ' Foto dipasang oleh pengurus.'}
                                </p>
                            </div>
                            <Badge variant="secondary" className="text-[10px]">
                                Aktif &amp; Terverifikasi
                            </Badge>
                        </div>

                        <div className="mt-3 rounded-xl border border-border/60 bg-muted/30 px-3 py-2">
                            <span className="block text-[11px] text-muted-foreground">
                                Masa Berlaku Kredensial
                            </span>
                            <p className="mt-0.5 font-mono text-xs font-semibold text-foreground">
                                {activeSemester?.name ? `Semester ${activeSemester.name}` : 'Periode Aktif'}
                            </p>
                        </div>

                        <div className="mt-4">
                            <MemberCard
                                fullName={user.fullName}
                                email={user.email}
                                barcodeId={user.barcodeId}
                                batch={user.batch}
                                divisionName={user.division?.name ?? null}
                                roles={user.roles}
                            />
                        </div>
                    </Card>
                </div>
            </div>
        </div>
    );
}
