import type { RoleCode } from '@/lib/rbac';
import type { ActionResponse, Actor } from './types';
import { eq, inArray } from 'drizzle-orm';
import { db } from '@/lib/db';
import { roles, userRoles } from '@/lib/db/schema';
import { recordAuditLog } from '@/lib/audit';

export async function updateUserRoles(
    actor: Actor,
    targetUserId: string,
    newRoleCodes: RoleCode[]
): Promise<ActionResponse> {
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

    await recordAuditLog({
        actor: { id: actor.id, name: actor.fullName, email: actor.email },
        module: 'RBAC',
        action: 'ASSIGN',
        entityType: 'user_roles',
        entityId: targetUserId,
        summary: `Memperbarui role pengguna menjadi [${newRoleCodes.join(', ')}]`,
        afterData: { roles: newRoleCodes },
    });

    return { success: true, message: 'Role pengguna berhasil diperbarui.' };
}
