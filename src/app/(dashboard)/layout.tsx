import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { getCurrentUserWithRoles } from '@/lib/rbac';
import { AppTopbar } from '@/components/layout/app-topbar';

export const instant = false;

async function DashboardShell({ children }: { children: React.ReactNode }) {
    await connection();
    const user = await getCurrentUserWithRoles();
    if (!user) redirect('/login');

    return (
        <div className="flex min-h-screen flex-col bg-background ambient-canvas">
            <AppTopbar
                user={{
                    fullName: user.fullName,
                    email: user.email,
                    barcodeId: user.barcodeId,
                    divisionName: user.division?.name ?? null,
                    roles: user.roles,
                }}
            />
            <main className="flex-1 w-full px-4 py-6 sm:px-6 lg:px-8">
                <div className="mx-auto w-full max-w-7xl">{children}</div>
            </main>
        </div>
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
