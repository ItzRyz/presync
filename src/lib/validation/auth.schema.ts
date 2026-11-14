import { z } from 'zod';

export const loginSchema = z.object({
    email: z.email({ message: 'Format email tidak valid' }),
    password: z.string().min(6, { message: 'Password minimal 6 karakter' }),
    rememberMe: z.boolean().optional(),
});

export const registerSchema = z.object({
    fullName: z.string().min(3, { message: 'Nama lengkap minimal 3 karakter' }),
    email: z.email({ message: 'Format email tidak valid' }),
    password: z.string().min(6, { message: 'Password minimal 6 karakter' }),
    divisionCode: z.enum(['WEB_DEV', 'UI_UX', 'ML'], {
        message: 'Pilih divisi yang valid',
    }),
});

export const resetPasswordSchema = z
    .object({
        email: z.email({ message: 'Format email tidak valid' }),
        barcodeId: z
            .string()
            .trim()
            .toUpperCase()
            .regex(/^ISC\d{7}$/, {
                message: 'Format Kode Anggota tidak valid (contoh: ISC2601009)',
            }),
        newPassword: z.string().min(6, { message: 'Password baru minimal 6 karakter' }),
        confirmPassword: z.string().min(6, { message: 'Konfirmasi password minimal 6 karakter' }),
    })
    .refine((data) => data.newPassword === data.confirmPassword, {
        message: 'Konfirmasi password tidak cocok',
        path: ['confirmPassword'],
    });

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;