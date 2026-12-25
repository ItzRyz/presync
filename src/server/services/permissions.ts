import { and, eq } from 'drizzle-orm';
import type {
    CreateMenuInput,
    RoleMenuPermissionInput,
    UpdateMenuInput,
    UserMenuOverrideInput,
} from '@/lib/validation/admin.schema';
import { db } from '@/lib/db';
import { appMenus, roleMenuPermissions, userMenuPermissions } from '@/lib/db/schema';
import { recordAuditLog } from '@/lib/audit';
import { CACHE_KEYS, invalidateCache } from '@/lib/cache/redis';
import type { ActionResponse, Actor } from './types';


export async function toggleRoleMenuPermission(
    actor: Actor,
    input: RoleMenuPermissionInput
): Promise<ActionResponse> {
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

    return {
        success: true,
        message: input.canAccess ? 'Akses menu untuk role diaktifkan.' : 'Akses menu untuk role dicabut.',
    };
}

export async function setUserMenuOverride(
    actor: Actor,
    input: UserMenuOverrideInput
): Promise<ActionResponse> {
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

    return {
        success: true,
        message:
            input.effect === 'INHERIT'
                ? 'Override dihapus (kembali mengikuti role).'
                : `Override user diset ke ${input.effect}.`,
    };
}

export async function createAppMenu(
    actor: Actor,
    input: CreateMenuInput
): Promise<ActionResponse> {
    const existing = await db
        .select({ id: appMenus.id })
        .from(appMenus)
        .where(eq(appMenus.key, input.key))
        .limit(1);

    if (existing.length > 0) {
        return { success: false, message: `Key menu "${input.key}" sudah digunakan.` };
    }

    const [created] = await db.insert(appMenus).values(input).returning({ id: appMenus.id });

    await recordAuditLog({
        actor: { id: actor.id, name: actor.fullName, email: actor.email },
        module: 'PERMISSIONS',
        action: 'CREATE',
        entityType: 'app_menu',
        entityId: created?.id ?? input.key,
        summary: `Menambahkan menu aplikasi "${input.label}" (${input.key})`,
        afterData: input,
    });

    await invalidateCache(CACHE_KEYS.APP_MENUS);
    return { success: true, message: `Menu "${input.label}" berhasil ditambahkan.` };
}

export async function updateAppMenu(
    actor: Actor,
    input: UpdateMenuInput
): Promise<ActionResponse> {
    const { id, ...rest } = input;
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
    return { success: true, message: `Menu "${rest.label}" berhasil diperbarui.` };
}

export async function deleteAppMenu(
    actor: Actor,
    menuId: string
): Promise<ActionResponse> {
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
    return { success: true, message: 'Menu berhasil dihapus dari katalog.' };
}
