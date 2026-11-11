// src/lib/rbac.ts
import { cache } from 'react';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { eq } from 'drizzle-orm';
import { db } from '@/lib/db';
import { users } from '@/lib/db';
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
  await connection();
  const supabase = await createClient();
  const {
    data: { user: authUser },
    error,
  } = await supabase.auth.getUser();

  if (error || !authUser) return null;

  const userProfile = await db.query.users.findFirst({
    where: eq(users.id, authUser.id),
    with: {
      division: true,
      userRoles: {
        with: {
          role: true,
        },
      },
    },
  });

  if (!userProfile || !userProfile.isActive) return null;

  const assignedRoles = userProfile.userRoles.map((ur) => ur.role.code as RoleCode);

  return {
    id: userProfile.id,
    email: userProfile.email,
    fullName: userProfile.fullName,
    barcodeId: userProfile.barcodeId,
    division: userProfile.division
      ? {
          id: userProfile.division.id,
          code: userProfile.division.code,
          name: userProfile.division.name,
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