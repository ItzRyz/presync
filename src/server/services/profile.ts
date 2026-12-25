import { isAPIError } from 'better-auth/api';
import { eq } from 'drizzle-orm';
import type { ChangeOwnPasswordInput, UpdateOwnProfileInput } from '@/lib/validation/auth.schema';
import { db } from '@/lib/db';
import { users } from '@/lib/db/schema';
import { auth } from '@/lib/auth';
import { recordAuditLog } from '@/lib/audit';
import { notifyPasswordChanged } from './password-links';
import type { ActionResponse, Actor } from './types';

export async function updateOwnProfile(
    user: Actor,
    input: UpdateOwnProfileInput
): Promise<ActionResponse> {
    await db
        .update(users)
        .set({ fullName: input.fullName })
        .where(eq(users.id, user.id));

    await recordAuditLog({
        actor: { id: user.id, name: user.fullName, email: user.email },
        module: 'PROFILE',
        action: 'UPDATE',
        entityType: 'user',
        entityId: user.id,
        summary: `Memperbarui nama profil menjadi "${input.fullName}"`,
        beforeData: { fullName: user.fullName },
        afterData: { fullName: input.fullName },
    });


    return { success: true, message: 'Nama profil berhasil diperbarui.' };
}

export async function changeOwnPassword(
    user: Actor,
    input: ChangeOwnPasswordInput,
    requestHeaders: Headers
): Promise<{ result: ActionResponse; headers?: Headers }> {
    let headers;
    try {
        ({ headers } = await auth.api.changePassword({
            body: {
                currentPassword: input.currentPassword,
                newPassword: input.newPassword,
                revokeOtherSessions: true,
            },
            headers: requestHeaders,
            returnHeaders: true,
        }));
    } catch (error) {
        if (isAPIError(error) && error.body?.code === 'INVALID_PASSWORD') {
            return { result: { success: false, message: 'Password saat ini tidak sesuai.' } };
        }
        throw error;
    }

    await recordAuditLog({
        actor: { id: user.id, name: user.fullName, email: user.email },
        module: 'AUTH',
        action: 'PASSWORD_CHANGE',
        entityType: 'user',
        entityId: user.id,
        summary: `Mengubah password akun (${user.email})`,
    });

    notifyPasswordChanged(user);
    return { result: { success: true, message: 'Password akun berhasil diperbarui.' }, headers };
}
