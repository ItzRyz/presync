import { asc, eq } from 'drizzle-orm';
import { db } from '../client';
import {
    appMenus,
    roleMenuPermissions,
    roles,
    userMenuPermissions,
    userRoles,
    users,
} from '../schema';
import { ensureDefaultMenusSeeded } from '../seed-menus';

export type AppMenuRow = {
    id: string;
    key: string;
    label: string;
    href: string;
    groupKey: string;
    sortOrder: number;
    isActive: boolean;
};

export type PermissionRoleRow = {
    id: string;
    code: string;
    name: string;
};

export type RoleMenuPermissionRow = {
    roleId: string;
    menuId: string;
    canAccess: boolean;
};

export type PermissionUserRow = {
    id: string;
    fullName: string;
    email: string;
    barcodeId: string;
    isActive: boolean;
    roleIds: string[];
    roleCodes: string[];
};

export type UserMenuOverrideRow = {
    userId: string;
    menuId: string;
    effect: 'ALLOW' | 'DENY';
};

export async function getPermissionsWorkspaceData() {
    await ensureDefaultMenusSeeded();

    const [menus, roleList, rolePerms, userRows, userRoleRows, userOverrides] = await Promise.all([
        db
            .select({
                id: appMenus.id,
                key: appMenus.key,
                label: appMenus.label,
                href: appMenus.href,
                groupKey: appMenus.groupKey,
                sortOrder: appMenus.sortOrder,
                isActive: appMenus.isActive,
            })
            .from(appMenus)
            .orderBy(asc(appMenus.sortOrder), asc(appMenus.label)),
        db
            .select({
                id: roles.id,
                code: roles.code,
                name: roles.name,
            })
            .from(roles)
            .orderBy(asc(roles.code)),
        db
            .select({
                roleId: roleMenuPermissions.roleId,
                menuId: roleMenuPermissions.menuId,
                canAccess: roleMenuPermissions.canAccess,
            })
            .from(roleMenuPermissions),
        db
            .select({
                id: users.id,
                fullName: users.fullName,
                email: users.email,
                barcodeId: users.barcodeId,
                isActive: users.isActive,
            })
            .from(users)
            .orderBy(asc(users.fullName)),
        db
            .select({
                userId: userRoles.userId,
                roleId: userRoles.roleId,
                roleCode: roles.code,
            })
            .from(userRoles)
            .innerJoin(roles, eq(userRoles.roleId, roles.id)),
        db
            .select({
                userId: userMenuPermissions.userId,
                menuId: userMenuPermissions.menuId,
                effect: userMenuPermissions.effect,
            })
            .from(userMenuPermissions),
    ]);

    const rolesByUser = new Map<string, { roleIds: string[]; roleCodes: string[] }>();
    for (const ur of userRoleRows) {
        const prev = rolesByUser.get(ur.userId) ?? { roleIds: [], roleCodes: [] };
        prev.roleIds.push(ur.roleId);
        prev.roleCodes.push(ur.roleCode);
        rolesByUser.set(ur.userId, prev);
    }

    const usersList: PermissionUserRow[] = userRows.map((u) => {
        const assigned = rolesByUser.get(u.id);
        return {
            ...u,
            roleIds: assigned?.roleIds ?? [],
            roleCodes: assigned?.roleCodes ?? [],
        };
    });

    return {
        menus,
        roles: roleList,
        rolePermissions: rolePerms,
        users: usersList,
        userOverrides,
    };
}

