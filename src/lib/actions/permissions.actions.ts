'use server';

import { revalidatePath } from 'next/cache';
import { unstable_rethrow } from 'next/navigation';
import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/lib/db';
import { appMenus, roleMenuPermissions, userMenuPermissions } from '@/lib/db/schema';
import { requireRoles } from '@/lib/rbac';
import { recordAuditLog } from '@/lib/audit';
import { CACHE_KEYS, invalidateCache } from '@/lib/cache/redis';

type ActionResponse = {
    success: boolean;
    message: string;
};

const createMenuSchema = z.object({
    key: z
        .string()
        .trim()
        .toLowerCase()
        .min(2, { message: 'Key menu minimal 2 karakter' })
        .max(100)
        .regex(/^[a-z0-9._-]+$/, {
            message: 'Key menu hanya huruf kecil, angka, titik, underscore, atau strip',
        }),
    label: z.string().trim().min(2, { message: 'Label menu minimal 2 karakter' }).max(100),
    href: z
        .string()
        .trim()
        .min(1, { message: 'URL / href wajib diisi' })
        .max(200)
        .refine((v) => v.startsWith('/'), { message: 'URL / href harus diawali "/"' }),
    groupKey: z.enum(['main', 'classes', 'finance', 'admin']),
    sortOrder: z.number().int().min(0).max(9999),
    isActive: z.boolean(),
});

const updateMenuSchema = createMenuSchema.omit({ key: true }).extend({
    id: z.string().uuid({ message: 'ID menu tidak valid' }),
});

function revalidateAllMenuPaths() {
    revalidatePath('/', 'layout');
    revalidatePath('/admin/permissions');
    revalidatePath('/dashboard');
    revalidatePath('/classes');
    revalidatePath('/finance');
}

export async function toggleRoleMenuPermissionAction(input: {
    roleId: string;
    menuId: string;
    canAccess: boolean;
}): Promise<ActionResponse> {
    try {
        const actor = await requireRoles(['ADMIN']);

        if (!z.string().uuid().safeParse(input.roleId).success || !z.string().uuid().safeParse(input.menuId).success) {
            return { success: false, message: 'Parameter role atau menu tidak valid.' };
        }

        await db
            .insert(roleMenuPermissions)
            .values({
                roleId: input.roleId,
                menuId: input.menuId,
                canAccess: input.canAccess,
            })
            .onConflictDoUpdate({
                target: [roleMenuPermissions.roleId, roleMenuPermissions.menuId],
                set: { canAccess: input.canAccess },
            });

        await recordAuditLog({
            actor: { id: actor.id, name: actor.fullName, email: actor.email },
            module: 'PERMISSIONS',
            action: input.canAccess ? 'ASSIGN' : 'REVOKE',
            entityType: 'role_menu_permission',
            entityId: `${input.roleId}:${input.menuId}`,
            summary: input.canAccess ? 'Mengaktifkan akses menu untuk role' : 'Mencabut akses menu untuk role',
            afterData: { roleId: input.roleId, menuId: input.menuId, canAccess: input.canAccess },
        });

        revalidateAllMenuPaths();
        return {
            success: true,
            message: input.canAccess ? 'Akses menu untuk role diaktifkan.' : 'Akses menu untuk role dicabut.',
        };
    } catch (error) {
        unstable_rethrow(error);
        return {
            success: false,
            message: error instanceof Error ? error.message : 'Gagal memperbarui izin role.',
        };
    }
}

export async function setUserMenuOverrideAction(input: {
    userId: string;
    menuId: string;
    effect: 'INHERIT' | 'ALLOW' | 'DENY';
}): Promise<ActionResponse> {
    try {
        const actor = await requireRoles(['ADMIN']);

        if (!z.string().uuid().safeParse(input.userId).success || !z.string().uuid().safeParse(input.menuId).success) {
            return { success: false, message: 'Parameter user atau menu tidak valid.' };
        }

        if (input.effect === 'INHERIT') {
            await db
                .delete(userMenuPermissions)
                .where(
                    and(
                        eq(userMenuPermissions.userId, input.userId),
                        eq(userMenuPermissions.menuId, input.menuId)
                    )
                );
        } else {
            await db
                .insert(userMenuPermissions)
                .values({
                    userId: input.userId,
                    menuId: input.menuId,
                    effect: input.effect,
                })
                .onConflictDoUpdate({
                    target: [userMenuPermissions.userId, userMenuPermissions.menuId],
                    set: { effect: input.effect },
                });
        }

        await recordAuditLog({
            actor: { id: actor.id, name: actor.fullName, email: actor.email },
            module: 'PERMISSIONS',
            action: 'UPDATE',
            entityType: 'user_menu_permission',
            entityId: `${input.userId}:${input.menuId}`,
            summary: `Mengatur override akses menu user menjadi ${input.effect}`,
            afterData: { userId: input.userId, menuId: input.menuId, effect: input.effect },
        });

        revalidateAllMenuPaths();
        return {
            success: true,
            message:
                input.effect === 'INHERIT'
                    ? 'Override dihapus (kembali mengikuti role).'
                    : `Override user diset ke ${input.effect}.`,
        };
    } catch (error) {
        unstable_rethrow(error);
        return {
            success: false,
            message: error instanceof Error ? error.message : 'Gagal memperbarui override user.',
        };
    }
}

export async function createAppMenuAction(input: z.infer<typeof createMenuSchema>): Promise<ActionResponse> {
    try {
        const actor = await requireRoles(['ADMIN']);

        const parsed = createMenuSchema.safeParse(input);
        if (!parsed.success) {
            return { success: false, message: parsed.error.issues[0].message };
        }

        const existing = await db
            .select({ id: appMenus.id })
            .from(appMenus)
            .where(eq(appMenus.key, parsed.data.key))
            .limit(1);

        if (existing.length > 0) {
            return { success: false, message: `Key menu "${parsed.data.key}" sudah digunakan.` };
        }

        const [created] = await db.insert(appMenus).values(parsed.data).returning({ id: appMenus.id });

        await recordAuditLog({
            actor: { id: actor.id, name: actor.fullName, email: actor.email },
            module: 'PERMISSIONS',
            action: 'CREATE',
            entityType: 'app_menu',
            entityId: created?.id ?? parsed.data.key,
            summary: `Menambahkan menu aplikasi "${parsed.data.label}" (${parsed.data.key})`,
            afterData: parsed.data,
        });

        await invalidateCache(CACHE_KEYS.APP_MENUS);
        revalidateAllMenuPaths();
        return { success: true, message: `Menu "${parsed.data.label}" berhasil ditambahkan.` };
    } catch (error) {
        unstable_rethrow(error);
        return {
            success: false,
            message: error instanceof Error ? error.message : 'Gagal membuat menu baru.',
        };
    }
}

export async function updateAppMenuAction(input: z.infer<typeof updateMenuSchema>): Promise<ActionResponse> {
    try {
        const actor = await requireRoles(['ADMIN']);

        const parsed = updateMenuSchema.safeParse(input);
        if (!parsed.success) {
            return { success: false, message: parsed.error.issues[0].message };
        }

        const { id, ...rest } = parsed.data;
        await db.update(appMenus).set(rest).where(eq(appMenus.id, id));

        await recordAuditLog({
            actor: { id: actor.id, name: actor.fullName, email: actor.email },
            module: 'PERMISSIONS',
            action: 'UPDATE',
            entityType: 'app_menu',
            entityId: id,
            summary: `Memperbarui menu aplikasi "${rest.label}"`,
            afterData: rest,
        });

        await invalidateCache(CACHE_KEYS.APP_MENUS);
        revalidateAllMenuPaths();
        return { success: true, message: `Menu "${rest.label}" berhasil diperbarui.` };
    } catch (error) {
        unstable_rethrow(error);
        return {
            success: false,
            message: error instanceof Error ? error.message : 'Gagal memperbarui menu.',
        };
    }
}

export async function deleteAppMenuAction(menuId: string): Promise<ActionResponse> {
    try {
        const actor = await requireRoles(['ADMIN']);

        if (!z.string().uuid().safeParse(menuId).success) {
            return { success: false, message: 'ID menu tidak valid.' };
        }

        await db.delete(appMenus).where(eq(appMenus.id, menuId));

        await recordAuditLog({
            actor: { id: actor.id, name: actor.fullName, email: actor.email },
            module: 'PERMISSIONS',
            action: 'DELETE',
            entityType: 'app_menu',
            entityId: menuId,
            summary: `Menghapus menu aplikasi (${menuId})`,
        });

        await invalidateCache(CACHE_KEYS.APP_MENUS);
        revalidateAllMenuPaths();
        return { success: true, message: 'Menu berhasil dihapus dari katalog.' };
    } catch (error) {
        unstable_rethrow(error);
        return {
            success: false,
            message: error instanceof Error ? error.message : 'Gagal menghapus menu.',
        };
    }
}

