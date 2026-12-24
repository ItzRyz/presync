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

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
