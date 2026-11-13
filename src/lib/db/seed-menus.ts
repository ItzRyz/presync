import { asc } from 'drizzle-orm';
import { db } from '@/lib/db';
import { appMenus, roleMenuPermissions, roles } from '@/lib/db/schema';

export type DefaultMenuDef = {
    key: string;
    label: string;
    href: string;
    groupKey: 'main' | 'classes' | 'finance' | 'admin';
    sortOrder: number;
    defaultRoles: string[];
};

export const DEFAULT_APP_MENUS: DefaultMenuDef[] = [
    {
        key: 'dashboard',
        label: 'Dashboard',
        href: '/dashboard',
        groupKey: 'main',
        sortOrder: 10,
        defaultRoles: ['ADMIN', 'CLASS_MANAGER', 'TREASURER', 'MEMBER'],
    },
    {
        key: 'classes.list',
        label: 'Jadwal Kelas',
        href: '/classes',
        groupKey: 'classes',
        sortOrder: 20,
        defaultRoles: ['ADMIN', 'CLASS_MANAGER', 'TREASURER', 'MEMBER'],
    },
    {
        key: 'classes.scan',
        label: 'Stasiun Scanner',
        href: '/classes/scan',
        groupKey: 'classes',
        sortOrder: 21,
        defaultRoles: ['ADMIN', 'CLASS_MANAGER'],
    },
    {
        key: 'classes.history',
        label: 'Riwayat Presensi',
        href: '/classes/history',
        groupKey: 'classes',
        sortOrder: 22,
        defaultRoles: ['ADMIN', 'CLASS_MANAGER', 'TREASURER', 'MEMBER'],
    },
    {
        key: 'finance.dashboard',
        label: 'Dashboard Keuangan',
        href: '/finance',
        groupKey: 'finance',
        sortOrder: 30,
        defaultRoles: ['ADMIN', 'CLASS_MANAGER', 'TREASURER', 'MEMBER'],
    },
    {
        key: 'finance.dues',
        label: 'Input Uang Kas',
        href: '/finance/dues',
        groupKey: 'finance',
        sortOrder: 31,
        defaultRoles: ['ADMIN', 'TREASURER'],
    },
    {
        key: 'finance.transactions',
        label: 'Log Transaksi',
        href: '/finance/transactions',
        groupKey: 'finance',
        sortOrder: 32,
        defaultRoles: ['ADMIN', 'CLASS_MANAGER', 'TREASURER', 'MEMBER'],
    },
    {
        key: 'finance.ledger',
        label: 'Buku Besar Umum',
        href: '/finance/ledger',
        groupKey: 'finance',
        sortOrder: 33,
        defaultRoles: ['ADMIN', 'CLASS_MANAGER', 'TREASURER', 'MEMBER'],
    },
    {
        key: 'admin.console',
        label: 'Overview Admin',
        href: '/admin',
        groupKey: 'admin',
        sortOrder: 40,
        defaultRoles: ['ADMIN'],
    },
    {
        key: 'admin.users',
        label: 'Pengguna & RBAC',
        href: '/admin/users',
        groupKey: 'admin',
        sortOrder: 41,
        defaultRoles: ['ADMIN'],
    },
    {
        key: 'admin.roles',
        label: 'Master Roles',
        href: '/admin/roles',
        groupKey: 'admin',
        sortOrder: 42,
        defaultRoles: ['ADMIN'],
    },
    {
        key: 'admin.divisions',
        label: 'Master Divisi',
        href: '/admin/divisions',
        groupKey: 'admin',
        sortOrder: 43,
        defaultRoles: ['ADMIN'],
    },
    {
        key: 'admin.batches',
        label: 'Master Batch',
        href: '/admin/batches',
        groupKey: 'admin',
        sortOrder: 44,
        defaultRoles: ['ADMIN'],
    },
    {
        key: 'admin.operations',
        label: 'Kelas, Presensi & Kas',
        href: '/admin/operations',
        groupKey: 'admin',
        sortOrder: 45,
        defaultRoles: ['ADMIN'],
    },
    {
        key: 'admin.audit',
        label: 'Audit Log',
        href: '/admin/audit-logs',
        groupKey: 'admin',
        sortOrder: 46,
        defaultRoles: ['ADMIN'],
    },
    {
        key: 'admin.semesters',
        label: 'Master Semester',
        href: '/admin/semesters',
        groupKey: 'admin',
        sortOrder: 44,
        defaultRoles: ['ADMIN'],
    },
    {
        key: 'admin.permissions',
        label: 'Hak Akses Menu',
        href: '/admin/permissions',
        groupKey: 'admin',
        sortOrder: 45,
        defaultRoles: ['ADMIN'],
    },
];

export async function ensureDefaultMenusSeeded(): Promise<void> {
    const existingMenus = await db
        .select({ id: appMenus.id, key: appMenus.key })
        .from(appMenus)
        .orderBy(asc(appMenus.sortOrder));

    const existingKeys = new Set(existingMenus.map((m) => m.key));
    const missingDefs = DEFAULT_APP_MENUS.filter((def) => !existingKeys.has(def.key));
    if (missingDefs.length === 0) return;

    const allRoles = await db.select({ id: roles.id, code: roles.code }).from(roles);
    const roleByCode = new Map(allRoles.map((r) => [r.code, r.id]));

    for (const def of missingDefs) {
        const [inserted] = await db
            .insert(appMenus)
            .values({
                key: def.key,
                label: def.label,
                href: def.href,
                groupKey: def.groupKey,
                sortOrder: def.sortOrder,
                isActive: true,
            })
            .onConflictDoNothing({ target: appMenus.key })
            .returning({ id: appMenus.id });

        const menuId = inserted?.id;
        if (!menuId) continue;

        for (const roleCode of def.defaultRoles) {
            const roleId = roleByCode.get(roleCode);
            if (!roleId) continue;
            await db
                .insert(roleMenuPermissions)
                .values({
                    roleId,
                    menuId,
                    canAccess: true,
                })
                .onConflictDoNothing();
        }
    }
}

