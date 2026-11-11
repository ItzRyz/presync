import { z } from 'zod';

export const createUserAdminSchema = z.object({
    fullName: z.string().min(3, { message: 'Nama lengkap minimal 3 karakter' }),
    email: z.string().email({ message: 'Format email tidak valid' }),
    password: z.string().min(6, { message: 'Password minimal 6 karakter' }),
    divisionId: z.string().uuid({ message: 'Divisi wajib dipilih' }).nullable().optional(),
    roleCodes: z.array(z.string()).min(1, { message: 'Minimal 1 role wajib dipilih' }),
});

export const updateUserAdminSchema = z.object({
    userId: z.string().uuid({ message: 'ID pengguna tidak valid' }),
    fullName: z.string().min(3, { message: 'Nama lengkap minimal 3 karakter' }),
    email: z.string().email({ message: 'Format email tidak valid' }),
    divisionId: z.string().uuid({ message: 'Divisi tidak valid' }).nullable().optional(),
});

export const deleteUserAdminSchema = z.object({
    userId: z.string().uuid({ message: 'ID pengguna tidak valid' }),
});

export const createRoleSchema = z.object({
    code: z
        .string()
        .min(2, { message: 'Kode role minimal 2 karakter' })
        .max(50)
        .regex(/^[A-Z0-9_]+$/, { message: 'Kode role harus huruf kapital, angka, atau underscore' }),
    name: z.string().min(3, { message: 'Nama role minimal 3 karakter' }).max(100),
    description: z.string().max(255).optional(),
});

export const updateRoleSchema = z.object({
    roleId: z.string().uuid({ message: 'ID role tidak valid' }),
    name: z.string().min(3, { message: 'Nama role minimal 3 karakter' }).max(100),
    description: z.string().max(255).optional(),
});

export const deleteRoleSchema = z.object({
    roleId: z.string().uuid({ message: 'ID role tidak valid' }),
});

export type CreateUserAdminInput = z.infer<typeof createUserAdminSchema>;
export type UpdateUserAdminInput = z.infer<typeof updateUserAdminSchema>;
export type DeleteUserAdminInput = z.infer<typeof deleteUserAdminSchema>;
export type CreateRoleInput = z.infer<typeof createRoleSchema>;
export type UpdateRoleInput = z.infer<typeof updateRoleSchema>;
export const bulkImportUserItemSchema = z.object({
    fullName: z.string().min(3, { message: 'Nama lengkap minimal 3 karakter' }),
    email: z.string().email({ message: 'Format email tidak valid' }),
    password: z.string().min(6, { message: 'Password minimal 6 karakter' }),
    divisionCode: z.string().optional().nullable(),
    roleCodes: z.array(z.string()).default(['MEMBER']),
});

export type BulkImportUserItem = z.infer<typeof bulkImportUserItemSchema>;
