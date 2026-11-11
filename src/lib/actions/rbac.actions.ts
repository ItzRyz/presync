'use server';

import { revalidatePath } from 'next/cache';
import { eq, inArray } from 'drizzle-orm';
import { db } from '@/lib/db';
import { roles, userRoles } from '@/lib/db/schema';
import { requireRoles, type RoleCode } from '@/lib/rbac';

export async function updateUserRolesAction(
    targetUserId: string,
    newRoleCodes: RoleCode[]
): Promise<{ success: boolean; message: string }> {
    try {
        await requireRoles(['ADMIN']);

        if (newRoleCodes.length === 0) {
            return { success: false, message: 'User wajib memiliki minimal 1 role.' };
        }

        const selectedRoles = await db
            .select()
            .from(roles)
            .where(inArray(roles.code, newRoleCodes));

        await db.transaction(async (tx) => {
            await tx.delete(userRoles).where(eq(userRoles.userId, targetUserId));

            const roleMappings = selectedRoles.map((r) => ({
                userId: targetUserId,
                roleId: r.id,
            }));

            await tx.insert(userRoles).values(roleMappings);
        });

        revalidatePath('/admin/users');
        return { success: true, message: 'Role pengguna berhasil diperbarui.' };
    } catch (error) {
        return {
            success: false,
            message: error instanceof Error ? error.message : 'Terjadi kesalahan sistem.',
        };
    }
}