import { z } from 'zod';

export const loginSchema = z.object({
    email: z.email({ message: 'Format email tidak valid' }),
    password: z.string().min(6, { message: 'Password minimal 6 karakter' }),
    rememberMe: z.boolean().optional(),
});

export type LoginInput = z.infer<typeof loginSchema>;

export const updateOwnProfileSchema = z.object({
    fullName: z
        .string()
        .trim()
        .min(3, { message: 'Nama lengkap minimal 3 karakter' })
        .max(255, { message: 'Nama lengkap maksimal 255 karakter' }),
});

export const changeOwnPasswordSchema = z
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

export type UpdateOwnProfileInput = z.infer<typeof updateOwnProfileSchema>;
export type ChangeOwnPasswordInput = z.infer<typeof changeOwnPasswordSchema>;

export const forgotPasswordSchema = z.object({
    email: z.email({ message: 'Format email tidak valid' }),
});

export const setPasswordSchema = z
    .object({
        token: z.string().min(1, { message: 'Link tidak lengkap. Buka lagi link dari pengurus.' }),
        newPassword: z
            .string()
            .min(6, { message: 'Password minimal 6 karakter' })
            .max(128, { message: 'Password maksimal 128 karakter' }),
        confirmPassword: z.string(),
    })
    .refine((data) => data.newPassword === data.confirmPassword, {
        message: 'Konfirmasi password tidak cocok',
        path: ['confirmPassword'],
    });

export type SetPasswordInput = z.infer<typeof setPasswordSchema>;
