'use server';

import { revalidatePath } from 'next/cache';
import { unstable_rethrow } from 'next/navigation';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/lib/db';
import { users } from '@/lib/db/schema';
import { getCurrentUserWithRoles } from '@/lib/rbac';
import { createClient } from '@/lib/supabase/server';
import { recordAuditLog } from '@/lib/audit';
import type { ActionResponse } from '@/lib/actions/auth.actions';

const updateOwnProfileSchema = z.object({
    fullName: z
        .string()
        .trim()
        .min(3, { message: 'Nama lengkap minimal 3 karakter' })
        .max(255, { message: 'Nama lengkap maksimal 255 karakter' }),
});

const changeOwnPasswordSchema = z
    .object({
        currentPassword: z.string().min(1, { message: 'Password saat ini wajib diisi' }),
        newPassword: z.string().min(6, { message: 'Password baru minimal 6 karakter' }),
        confirmPassword: z.string().min(1, { message: 'Konfirmasi password wajib diisi' }),
    })
    .refine((data) => data.newPassword === data.confirmPassword, {
        message: 'Konfirmasi password baru tidak cocok',
        path: ['confirmPassword'],
    })
    .refine((data) => data.currentPassword !== data.newPassword, {
        message: 'Password baru harus berbeda dari password saat ini',
        path: ['newPassword'],
    });

export async function updateOwnProfileAction(input: {
    fullName: string;
}): Promise<ActionResponse> {
    try {
        const user = await getCurrentUserWithRoles();
        if (!user) {
            return { success: false, message: 'Sesi tidak valid. Silakan login kembali.' };
        }

        const parsed = updateOwnProfileSchema.safeParse(input);
        if (!parsed.success) {
            return { success: false, message: parsed.error.issues[0].message };
        }

        await db
            .update(users)
            .set({ fullName: parsed.data.fullName })
            .where(eq(users.id, user.id));

        const supabase = await createClient();
        await supabase.auth.updateUser({
            data: { full_name: parsed.data.fullName },
        });

        await recordAuditLog({
            actor: { id: user.id, name: user.fullName, email: user.email },
            module: 'PROFILE',
            action: 'UPDATE',
            entityType: 'user',
            entityId: user.id,
            summary: `Memperbarui nama profil menjadi "${parsed.data.fullName}"`,
            beforeData: { fullName: user.fullName },
            afterData: { fullName: parsed.data.fullName },
        });

        revalidatePath('/profile');
        revalidatePath('/dashboard');
        revalidatePath('/', 'layout');

        return { success: true, message: 'Nama profil berhasil diperbarui.' };
    } catch (error) {
        unstable_rethrow(error);
        return {
            success: false,
            message: error instanceof Error ? error.message : 'Gagal memperbarui profil.',
        };
    }
}

export async function changeOwnPasswordAction(input: {
    currentPassword: string;
    newPassword: string;
    confirmPassword: string;
}): Promise<ActionResponse> {
    try {
        const user = await getCurrentUserWithRoles();
        if (!user) {
            return { success: false, message: 'Sesi tidak valid. Silakan login kembali.' };
        }

        const parsed = changeOwnPasswordSchema.safeParse(input);
        if (!parsed.success) {
            return { success: false, message: parsed.error.issues[0].message };
        }

        const supabase = await createClient();

        // Verifikasi password saat ini sebelum mengizinkan penggantian
        const { error: verifyError } = await supabase.auth.signInWithPassword({
            email: user.email,
            password: parsed.data.currentPassword,
        });

        if (verifyError) {
            return { success: false, message: 'Password saat ini tidak sesuai.' };
        }

        const { error: updateError } = await supabase.auth.updateUser({
            password: parsed.data.newPassword,
        });

        if (updateError) {
            return {
                success: false,
                message: 'Gagal memperbarui password: ' + updateError.message,
            };
        }

        await recordAuditLog({
            actor: { id: user.id, name: user.fullName, email: user.email },
            module: 'AUTH',
            action: 'PASSWORD_CHANGE',
            entityType: 'user',
            entityId: user.id,
            summary: `Mengubah password akun (${user.email})`,
        });

        return { success: true, message: 'Password akun berhasil diperbarui.' };
    } catch (error) {
        unstable_rethrow(error);
        return {
            success: false,
            message: error instanceof Error ? error.message : 'Gagal mengganti password.',
        };
    }
}
