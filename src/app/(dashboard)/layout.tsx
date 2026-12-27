import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { getAllowedMenuKeysForUser, getCurrentUserWithRoles, hasAnyRole } from '@/lib/rbac';
import { getActiveSemester } from '@/lib/db/queries/semesters';
import { ScanSync } from '@/components/attendance/scan-sync';
import { AppTopbar } from '@/components/layout/app-topbar';
import { UserStoreProvider } from '@/stores/user-store';

export const instant = false;

async function DashboardShell({ children }: { children: React.ReactNode }) {
    await connection();
    const user = await getCurrentUserWithRoles();
    if (!user) redirect('/login');

    const [allowedMenus, activeSemester] = await Promise.all([
        getAllowedMenuKeysForUser(user.id, user.roles),
        getActiveSemester(),
    ]);

    return (
        <UserStoreProvider
            user={{
                fullName: user.fullName,
                email: user.email,
                barcodeId: user.barcodeId,
                batch: user.batch,
                divisionName: user.division?.name ?? null,
                roles: user.roles,
                allowedMenus,
            }}
        >
            {hasAnyRole(user.roles, ['ADMIN', 'CLASS_MANAGER']) && <ScanSync />}
            <div className="min-h-screen bg-background ambient-canvas p-2 sm:p-4 lg:p-6">
                <div className="mx-auto flex min-h-[calc(100vh-1rem)] sm:min-h-[calc(100vh-2rem)] lg:min-h-[calc(100vh-3rem)] max-w-7xl flex-col overflow-hidden rounded-3xl border border-white/50 dark:border-white/10 bg-card/60 backdrop-blur-2xl shadow-[0_20px_50px_rgba(0,0,0,0.06)]">
                    <AppTopbar activeSemesterName={activeSemester?.name ?? null} />
                    <main className="flex-1 w-full px-4 py-6 sm:px-6 lg:px-8">
                        {children}
                    </main>
                </div>
            </div>
        </UserStoreProvider>
    );
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
    return (
        <Suspense
            fallback={
                <div className="flex min-h-screen items-center justify-center bg-background text-sm text-muted-foreground">
                    Memuat ruang kerja Presync ISC...
                </div>
            }
        >
            <DashboardShell>{children}</DashboardShell>
        </Suspense>
    );
}
