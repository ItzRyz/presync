// src/lib/rbac.ts
import { cache } from 'react';
import { redirect } from 'next/navigation';
import { eq } from 'drizzle-orm';
import { db } from '@/lib/db';
import { divisions, roles, userRoles, users } from '@/lib/db/schema';
import { createClient } from '@/lib/supabase/server';

export type RoleCode = 'ADMIN' | 'CLASS_MANAGER' | 'TREASURER' | 'MEMBER';

export interface AuthUserWithRoles {
  id: string;
  email: string;
  fullName: string;
  barcodeId: string;
  division: {
    id: string;
    code: string;
    name: string;
  } | null;
  roles: RoleCode[];
}

export const getCurrentUserWithRoles = cache(async (): Promise<AuthUserWithRoles | null> => {
  const supabase = await createClient();
  const {
    data: { user: authUser },
    error,
  } = await supabase.auth.getUser();

  if (error || !authUser) return null;

  const rows = await db
    .select({
      userId: users.id,
      email: users.email,
      fullName: users.fullName,
      barcodeId: users.barcodeId,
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
    .where(eq(users.id, authUser.id));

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
    division: first.divisionId
      ? {
          id: first.divisionId,
          code: first.divisionCode!,
          name: first.divisionName!,
        }
      : null,
    roles: assignedRoles,
  };
});

export function hasAnyRole(userRoles: RoleCode[], allowedRoles: RoleCode[]): boolean {
  return userRoles.some((role) => allowedRoles.includes(role));
}

export async function requireRoles(allowedRoles: RoleCode[]): Promise<AuthUserWithRoles> {
  const user = await getCurrentUserWithRoles();

  if (!user) {
    redirect('/login');
  }

  if (!hasAnyRole(user.roles, allowedRoles)) {
    throw new Error('FORBIDDEN: Anda tidak memiliki hak akses (Role) untuk operasi ini.');
  }

  return user;
}