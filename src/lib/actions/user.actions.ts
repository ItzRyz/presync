'use server';

import { revalidatePath } from 'next/cache';
import { unstable_rethrow } from 'next/navigation';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/lib/db';
import { users } from '@/lib/db/schema';
import { requireRoles } from '@/lib/rbac';
import { createAdminClient } from '@/lib/supabase/admin';
import type { ActionResponse } from './auth.actions';

const toggleUserStatusSchema = z.object({
    targetUserId: z.uuid({ message: 'ID pengguna tidak valid' }),
    isActive: z.boolean(),
});

const adminResetPasswordSchema = z.object({
    targetUserId: z.uuid({ message: 'ID pengguna tidak valid' }),
    newPassword: z.string().min(6, { message: 'Password baru minimal 6 karakter' }),
});

export async function toggleUserActiveStatusAction(
    targetUserId: string,
    isActive: boolean
): Promise<ActionResponse> {
    try {
        const admin = await requireRoles(['ADMIN']);

        const parsed = toggleUserStatusSchema.safeParse({ targetUserId, isActive });
        if (!parsed.success) {
            return { success: false, message: parsed.error.issues[0].message };
        }

        if (admin.id === parsed.data.targetUserId && !parsed.data.isActive) {
            return {
                success: false,
                message: 'Administrator tidak dapat menonaktifkan akunnya sendiri.',
            };
        }

        const [updated] = await db
            .update(users)
            .set({ isActive: parsed.data.isActive })
            .where(eq(users.id, parsed.data.targetUserId))
            .returning({ id: users.id, fullName: users.fullName, isActive: users.isActive });

        if (!updated) {
            return { success: false, message: 'Pengguna tidak ditemukan.' };
        }

        revalidatePath('/admin/users');
        return {
            success: true,
            message: updated.isActive
                ? `Akun ${updated.fullName} diaktifkan.`
                : `Akun ${updated.fullName} dinonaktifkan.`,
        };
    } catch (error) {
        unstable_rethrow(error);
        return {
            success: false,
            message: error instanceof Error ? error.message : 'Terjadi kesalahan sistem.',
        };
    }
}

export async function adminResetUserPasswordAction(
    targetUserId: string,
    newPassword: string
): Promise<ActionResponse> {
    try {
        await requireRoles(['ADMIN']);

        const parsed = adminResetPasswordSchema.safeParse({ targetUserId, newPassword });
        if (!parsed.success) {
            return { success: false, message: parsed.error.issues[0].message };
        }

        const existingUser = await db.query.users.findFirst({
            where: eq(users.id, parsed.data.targetUserId),
            columns: { id: true, fullName: true },
        });

        if (!existingUser) {
            return { success: false, message: 'Pengguna tidak ditemukan.' };
        }

        const supabaseAdmin = createAdminClient();
        const { error } = await supabaseAdmin.auth.admin.updateUserById(existingUser.id, {
            password: parsed.data.newPassword,
        });

        if (error) {
            return {
                success: false,
                message: 'Gagal mereset password: ' + error.message,
            };
        }

        return {
            success: true,
            message: `Password ${existingUser.fullName} berhasil direset.`,
        };
    } catch (error) {
        unstable_rethrow(error);
        return {
            success: false,
            message: error instanceof Error ? error.message : 'Terjadi kesalahan sistem.',
        };
    }
}
