// src/lib/rbac.ts
import { cache } from 'react';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { asc, eq, inArray } from 'drizzle-orm';
import { db } from '@/lib/db';
import {
  appMenus,
  divisions,
  roleMenuPermissions,
  roles,
  userMenuPermissions,
  userRoles,
  users,
} from '@/lib/db/schema';
import { auth } from '@/lib/auth';
import { CACHE_KEYS, CACHE_TTL, getOrSetCache } from '@/lib/cache/redis';

export type RoleCode = 'ADMIN' | 'CLASS_MANAGER' | 'TREASURER' | 'MEMBER' | (string & {});

export interface AuthUserWithRoles {
  id: string;
  email: string;
  fullName: string;
  barcodeId: string;
  batch: string;
  division: {
    id: string;
    code: string;
    name: string;
  } | null;
  roles: RoleCode[];
}

export const getCurrentUserWithRoles = cache(async () => findSessionUser(await headers()));

export async function findSessionUser(requestHeaders: Headers): Promise<AuthUserWithRoles | null> {
  // Perpanjangan sesi dilakukan di proxy, karena render tidak bisa menulis cookie.
  const session = await auth.api.getSession({
    headers: requestHeaders,
    query: { disableRefresh: true },
  });
  if (!session) return null;
  const userId = session.user.id;

  const rows = await db
    .select({
      userId: users.id,
      email: users.email,
      fullName: users.fullName,
      barcodeId: users.barcodeId,
      batch: users.batch,
      isActive: users.isActive,
      divisionId: divisions.id,
      divisionCode: divisions.code,
      divisionName: divisions.name,
      roleCode: roles.code,
    })
    .from(users)
    .leftJoin(divisions, eq(users.divisionId, divisions.id))
    .leftJoin(userRoles, eq(users.id, userRoles.userId))
    .leftJoin(roles, eq(userRoles.roleId, roles.id))
    .where(eq(users.id, userId));

  if (rows.length === 0 || !rows[0].isActive) return null;

  const first = rows[0];
  const assignedRoles = rows
    .map((r) => r.roleCode as RoleCode)
    .filter((r): r is RoleCode => Boolean(r));

  return {
    id: first.userId,
    email: first.email,
    fullName: first.fullName,
    barcodeId: first.barcodeId,
    batch: first.batch,
    division: first.divisionId
      ? {
          id: first.divisionId,
          code: first.divisionCode!,
          name: first.divisionName!,
        }
      : null,
    roles: assignedRoles,
  };
}

export function hasAnyRole(userRoles: RoleCode[], allowedRoles: RoleCode[]): boolean {
  return userRoles.some((role) => allowedRoles.includes(role));
}

/** Hanya bendahara dan admin yang boleh melihat siapa membayar berapa, apa pun izin menunya. */
export function canSeePayers(user: AuthUserWithRoles): boolean {
  return hasAnyRole(user.roles, ['ADMIN', 'TREASURER']);
}

export const getAllowedMenuKeysForUser = cache(
  async (userId: string, userRoleCodes: RoleCode[]): Promise<string[]> => {
    const menus = await getOrSetCache(
      CACHE_KEYS.APP_MENUS,
      CACHE_TTL.MASTER_DATA,
      () =>
        db
          .select({
            id: appMenus.id,
            key: appMenus.key,
            isActive: appMenus.isActive,
          })
          .from(appMenus)
          .orderBy(asc(appMenus.sortOrder))
    );

    const activeMenus = menus.filter((m) => m.isActive);
    const isAdmin = userRoleCodes.includes('ADMIN');

    const [rolePerms, userOverrides] = await Promise.all([
      userRoleCodes.length > 0
        ? db
            .select({
              menuId: roleMenuPermissions.menuId,
              canAccess: roleMenuPermissions.canAccess,
            })
            .from(roleMenuPermissions)
            .innerJoin(roles, eq(roleMenuPermissions.roleId, roles.id))
            .where(inArray(roles.code, userRoleCodes))
        : Promise.resolve([]),
      db
        .select({
          menuId: userMenuPermissions.menuId,
          effect: userMenuPermissions.effect,
        })
        .from(userMenuPermissions)
        .where(eq(userMenuPermissions.userId, userId)),
    ]);

    const roleAllowedSet = new Set<string>();
    for (const rp of rolePerms) {
      if (rp.canAccess) roleAllowedSet.add(rp.menuId);
    }

    const overrideMap = new Map<string, 'ALLOW' | 'DENY'>();
    for (const uo of userOverrides) {
      overrideMap.set(uo.menuId, uo.effect);
    }

    const allowedKeys: string[] = [];
    for (const menu of activeMenus) {
      // Anti-lockout: ADMIN selalu memiliki akses ke Console Admin & Permissions
      if (isAdmin && menu.key.startsWith('admin.')) {
        allowedKeys.push(menu.key);
        continue;
      }

      const override = overrideMap.get(menu.id);
      if (override === 'ALLOW') {
        allowedKeys.push(menu.key);
        continue;
      }
      if (override === 'DENY') {
        continue;
      }

      if (roleAllowedSet.has(menu.id)) {
        allowedKeys.push(menu.key);
      }
    }

    return allowedKeys;
  }
);

export async function requireMenuAccess(menuKey: string): Promise<AuthUserWithRoles> {
  const user = await getCurrentUserWithRoles();
  if (!user) {
    redirect('/login');
  }

  const allowedKeys = await getAllowedMenuKeysForUser(user.id, user.roles);
  if (!allowedKeys.includes(menuKey)) {
    redirect('/forbidden');
  }

  return user;
}

/** Halaman kas yang memuat nama pembayar; peran lain diarahkan ke ringkasan kas. */
export async function requirePayerAccess(menuKey: string): Promise<AuthUserWithRoles> {
  const user = await requireMenuAccess(menuKey);
  if (!canSeePayers(user)) redirect('/finance');
  return user;
}
