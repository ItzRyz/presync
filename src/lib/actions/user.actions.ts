'use server';

import { revalidatePath } from 'next/cache';
import { unstable_rethrow } from 'next/navigation';
import { count, eq, inArray, sql } from 'drizzle-orm';
import { db } from '@/lib/db';
import { batches, divisions, roles, userRoles, users } from '@/lib/db/schema';
import { requireRoles } from '@/lib/rbac';
import { createAdminClient } from '@/lib/supabase/admin';
import { recordAuditLog } from '@/lib/audit';
import { CACHE_KEYS, invalidateCache } from '@/lib/cache/redis';
import type { ActionResponse } from './auth.actions';
import {
    createUserAdminSchema,
    updateUserAdminSchema,
    deleteUserAdminSchema,
    createRoleSchema,
    updateRoleSchema,
    deleteRoleSchema,
    type CreateUserAdminInput,
    type UpdateUserAdminInput,
} from '@/lib/validation/admin.schema';

type DbTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

async function generateUniqueBarcodeId(
    tx: DbTransaction,
    year2d: string,
    prefix: string
): Promise<string> {
    await tx.execute(sql`CREATE SEQUENCE IF NOT EXISTS public.isc_member_barcode_seq START 1`);
    for (let attempt = 0; attempt < 20; attempt++) {
        const seqResult = await tx.execute<{ seq: string }>(
            sql`SELECT LPAD(NEXTVAL('public.isc_member_barcode_seq')::TEXT, 3, '0') AS seq`
        );
        const seq3d = seqResult.rows[0]?.seq;
        const candidate = seq3d
            ? `ISC${year2d}${prefix}${seq3d}`
            : `ISC${year2d}${prefix}${String(Date.now()).slice(-4)}`;

        const existing = await tx
            .select({ id: users.id })
            .from(users)
            .where(eq(users.barcodeId, candidate))
            .limit(1);

        if (existing.length === 0) {
            return candidate;
        }
    }
    throw new Error('Gagal menghasilkan ID ISC unik setelah beberapa percobaan.');
}

export async function createUserAdminAction(
    input: CreateUserAdminInput
): Promise<ActionResponse> {
    try {
        const actor = await requireRoles(['ADMIN']);

        const parsed = createUserAdminSchema.safeParse(input);
        if (!parsed.success) {
            return { success: false, message: parsed.error.issues[0].message };
        }

        const existingEmail = await db
            .select({ id: users.id })
            .from(users)
            .where(eq(users.email, parsed.data.email.toLowerCase()))
            .limit(1);

        if (existingEmail.length > 0) {
            return { success: false, message: 'Email sudah terdaftar di sistem.' };
        }

        const customBarcodeId = parsed.data.barcodeId?.trim().toUpperCase() || '';
        if (customBarcodeId) {
            const existingBarcode = await db
                .select({ id: users.id })
                .from(users)
                .where(eq(users.barcodeId, customBarcodeId))
                .limit(1);
            if (existingBarcode.length > 0) {
                return { success: false, message: 'ID ISC sudah digunakan oleh pengguna lain.' };
            }
        }

        // Cari prefix divisi
        let prefix = '01';
        if (parsed.data.divisionId) {
            const div = await db
                .select({ prefixCode: divisions.prefixCode })
                .from(divisions)
                .where(eq(divisions.id, parsed.data.divisionId))
                .limit(1);
            if (div.length > 0) prefix = div[0].prefixCode;
        }

        const supabaseAdmin = createAdminClient();
        const { data: createdAuth, error: authError } = await supabaseAdmin.auth.admin.createUser({
            email: parsed.data.email.toLowerCase(),
            password: parsed.data.password,
            email_confirm: true,
            user_metadata: {
                full_name: parsed.data.fullName,
            },
        });

        if (authError || !createdAuth.user) {
            return {
                success: false,
                message: 'Gagal membuat akun Supabase: ' + (authError?.message ?? 'Unknown error'),
            };
        }

        const newUserId = createdAuth.user.id;
        const normalizedEmail = parsed.data.email.toLowerCase();
        const year2d = String(new Date().getFullYear()).slice(-2);

        try {
            await db.transaction(async (tx) => {
                const barcodeId =
                    customBarcodeId || (await generateUniqueBarcodeId(tx, year2d, prefix));

                const [matchedBatch] = await tx
                    .select({ id: batches.id })
                    .from(batches)
                    .where(eq(batches.code, parsed.data.batch))
                    .limit(1);

                // Trigger on_auth_user_created dapat membuat baris users lebih dulu; upsert agar idempoten.
                await tx
                    .insert(users)
                    .values({
                        id: newUserId,
                        email: normalizedEmail,
                        fullName: parsed.data.fullName,
                        barcodeId,
                        batch: parsed.data.batch,
                        batchId: matchedBatch?.id ?? null,
                        divisionId: parsed.data.divisionId ?? null,
                        isActive: true,
                    })
                    .onConflictDoUpdate({
                        target: users.id,
                        set: {
                            email: normalizedEmail,
                            fullName: parsed.data.fullName,
                            barcodeId,
                            batch: parsed.data.batch,
                            batchId: matchedBatch?.id ?? null,
                            divisionId: parsed.data.divisionId ?? null,
                            isActive: true,
                        },
                    });

                if (parsed.data.roleCodes.length > 0) {
                    const targetRoles = await tx
                        .select({ id: roles.id })
                        .from(roles)
                        .where(inArray(roles.code, parsed.data.roleCodes));

                    if (targetRoles.length > 0) {
                        await tx.delete(userRoles).where(eq(userRoles.userId, newUserId));
                        await tx
                            .insert(userRoles)
                            .values(targetRoles.map((r) => ({ userId: newUserId, roleId: r.id })))
                            .onConflictDoNothing();
                    }
                }
            });
        } catch (dbErr) {
            try {
                await supabaseAdmin.auth.admin.deleteUser(newUserId);
            } catch {
                // ignore rollback failure
            }
            throw dbErr;
        }

        await recordAuditLog({
            actor: { id: actor.id, name: actor.fullName, email: actor.email },
            module: 'USERS',
            action: 'CREATE',
            entityType: 'user',
            entityId: parsed.data.email.toLowerCase(),
            summary: `Membuat pengguna baru ${parsed.data.fullName} (${parsed.data.email})`,
            afterData: {
                fullName: parsed.data.fullName,
                email: parsed.data.email.toLowerCase(),
                batch: parsed.data.batch,
                roleCodes: parsed.data.roleCodes,
            },
        });

        revalidatePath('/admin/users');
        return { success: true, message: `Pengguna ${parsed.data.fullName} berhasil dibuat.` };
    } catch (error) {
        unstable_rethrow(error);
        return {
            success: false,
            message: error instanceof Error ? error.message : 'Terjadi kesalahan sistem.',
        };
    }
}

export async function updateUserAdminAction(
    input: UpdateUserAdminInput
): Promise<ActionResponse> {
    try {
        const actor = await requireRoles(['ADMIN']);

        const parsed = updateUserAdminSchema.safeParse(input);
        if (!parsed.success) {
            return { success: false, message: parsed.error.issues[0].message };
        }

        const [existing] = await db
            .select({ id: users.id, email: users.email, barcodeId: users.barcodeId })
            .from(users)
            .where(eq(users.id, parsed.data.userId))
            .limit(1);

        if (!existing) {
            return { success: false, message: 'Pengguna tidak ditemukan.' };
        }

        if (parsed.data.barcodeId !== existing.barcodeId) {
            const [dupBarcode] = await db
                .select({ id: users.id })
                .from(users)
                .where(eq(users.barcodeId, parsed.data.barcodeId))
                .limit(1);
            if (dupBarcode) {
                return { success: false, message: 'ID ISC sudah digunakan oleh pengguna lain.' };
            }
        }

        // Jika email diubah, sinkronkan ke Supabase Auth
        if (parsed.data.email.toLowerCase() !== existing.email.toLowerCase()) {
            const supabaseAdmin = createAdminClient();
            const { error: updateAuthErr } = await supabaseAdmin.auth.admin.updateUserById(
                existing.id,
                { email: parsed.data.email.toLowerCase(), email_confirm: true }
            );
            if (updateAuthErr) {
                return { success: false, message: 'Gagal update email Supabase: ' + updateAuthErr.message };
            }
        }

        const [matchedBatch] = await db
            .select({ id: batches.id })
            .from(batches)
            .where(eq(batches.code, parsed.data.batch))
            .limit(1);

        await db
            .update(users)
            .set({
                fullName: parsed.data.fullName,
                email: parsed.data.email.toLowerCase(),
                batch: parsed.data.batch,
                batchId: matchedBatch?.id ?? null,
                barcodeId: parsed.data.barcodeId,
                divisionId: parsed.data.divisionId ?? null,
            })
            .where(eq(users.id, parsed.data.userId));

        await recordAuditLog({
            actor: { id: actor.id, name: actor.fullName, email: actor.email },
            module: 'USERS',
            action: 'UPDATE',
            entityType: 'user',
            entityId: parsed.data.userId,
            summary: `Memperbarui data pengguna ${parsed.data.fullName} (${parsed.data.email})`,
            afterData: {
                fullName: parsed.data.fullName,
                email: parsed.data.email.toLowerCase(),
                batch: parsed.data.batch,
                barcodeId: parsed.data.barcodeId,
                divisionId: parsed.data.divisionId ?? null,
            },
        });

        await invalidateCache(
            CACHE_KEYS.barcode(existing.barcodeId),
            CACHE_KEYS.barcode(parsed.data.barcodeId)
        );
        revalidatePath('/admin/users');
        return { success: true, message: 'Profil pengguna berhasil diperbarui.' };
    } catch (error) {
        unstable_rethrow(error);
        return {
            success: false,
            message: error instanceof Error ? error.message : 'Terjadi kesalahan sistem.',
        };
    }
}

export async function deleteUserAdminAction(
    targetUserId: string
): Promise<ActionResponse> {
    try {
        const admin = await requireRoles(['ADMIN']);

        const parsed = deleteUserAdminSchema.safeParse({ userId: targetUserId });
        if (!parsed.success) {
            return { success: false, message: parsed.error.issues[0].message };
        }

        if (admin.id === parsed.data.userId) {
            return {
                success: false,
                message: 'Administrator tidak dapat menghapus akunnya sendiri.',
            };
        }

        const [existing] = await db
            .select({ id: users.id, fullName: users.fullName, barcodeId: users.barcodeId })
            .from(users)
            .where(eq(users.id, parsed.data.userId))
            .limit(1);

        if (!existing) {
            return { success: false, message: 'Pengguna tidak ditemukan.' };
        }

        // Hapus dari database (cascade delete user_roles)
        await db.delete(users).where(eq(users.id, parsed.data.userId));

        // Hapus dari Supabase Auth
        try {
            const supabaseAdmin = createAdminClient();
            await supabaseAdmin.auth.admin.deleteUser(parsed.data.userId);
        } catch {
            // Lanjutkan jika auth sudah terhapus
        }

        await recordAuditLog({
            actor: { id: admin.id, name: admin.fullName, email: admin.email },
            module: 'USERS',
            action: 'DELETE',
            entityType: 'user',
            entityId: parsed.data.userId,
            summary: `Menghapus pengguna ${existing.fullName}`,
            beforeData: { fullName: existing.fullName },
        });

        await invalidateCache(CACHE_KEYS.barcode(existing.barcodeId));
        revalidatePath('/admin/users');
        return { success: true, message: `Pengguna ${existing.fullName} berhasil dihapus.` };
    } catch (error) {
        unstable_rethrow(error);
        return {
            success: false,
            message: error instanceof Error ? error.message : 'Terjadi kesalahan sistem.',
        };
    }
}

export async function toggleUserActiveStatusAction(
    targetUserId: string,
    isActive: boolean
): Promise<ActionResponse> {
    try {
        const admin = await requireRoles(['ADMIN']);

        if (!targetUserId) {
            return { success: false, message: 'ID pengguna tidak valid' };
        }

        if (admin.id === targetUserId && !isActive) {
            return {
                success: false,
                message: 'Administrator tidak dapat menonaktifkan akunnya sendiri.',
            };
        }

        const [updated] = await db
            .update(users)
            .set({ isActive })
            .where(eq(users.id, targetUserId))
            .returning({
                id: users.id,
                fullName: users.fullName,
                isActive: users.isActive,
                barcodeId: users.barcodeId,
            });

        if (!updated) {
            return { success: false, message: 'Pengguna tidak ditemukan.' };
        }

        await recordAuditLog({
            actor: { id: admin.id, name: admin.fullName, email: admin.email },
            module: 'USERS',
            action: 'UPDATE',
            entityType: 'user',
            entityId: targetUserId,
            summary: updated.isActive
                ? `Mengaktifkan akun ${updated.fullName}`
                : `Menonaktifkan akun ${updated.fullName}`,
            beforeData: { isActive: !updated.isActive },
            afterData: { isActive: updated.isActive },
        });

        await invalidateCache(CACHE_KEYS.barcode(updated.barcodeId));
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
        const actor = await requireRoles(['ADMIN']);

        if (!targetUserId || !newPassword || newPassword.length < 6) {
            return { success: false, message: 'Password baru minimal 6 karakter.' };
        }

        const [existingUser] = await db
            .select({ id: users.id, fullName: users.fullName })
            .from(users)
            .where(eq(users.id, targetUserId))
            .limit(1);

        if (!existingUser) {
            return { success: false, message: 'Pengguna tidak ditemukan.' };
        }

        const supabaseAdmin = createAdminClient();
        const { error } = await supabaseAdmin.auth.admin.updateUserById(existingUser.id, {
            password: newPassword,
        });

        if (error) {
            return {
                success: false,
                message: 'Gagal mereset password: ' + error.message,
            };
        }

        await recordAuditLog({
            actor: { id: actor.id, name: actor.fullName, email: actor.email },
            module: 'AUTH',
            action: 'RESET_PASSWORD',
            entityType: 'user',
            entityId: existingUser.id,
            summary: `Admin mereset password ${existingUser.fullName}`,
        });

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

// ==========================================
// CRUD ROLES ACTIONS
// ==========================================

export async function createRoleAction(
    input: { code: string; name: string; description?: string }
): Promise<ActionResponse> {
    try {
        const actor = await requireRoles(['ADMIN']);

        const parsed = createRoleSchema.safeParse(input);
        if (!parsed.success) {
            return { success: false, message: parsed.error.issues[0].message };
        }

        const existing = await db
            .select({ id: roles.id })
            .from(roles)
            .where(eq(roles.code, parsed.data.code.toUpperCase()))
            .limit(1);

        if (existing.length > 0) {
            return { success: false, message: `Kode role "${parsed.data.code}" sudah ada.` };
        }

        await db.insert(roles).values({
            code: parsed.data.code.toUpperCase(),
            name: parsed.data.name,
            description: parsed.data.description ?? null,
        });

        await recordAuditLog({
            actor: { id: actor.id, name: actor.fullName, email: actor.email },
            module: 'RBAC',
            action: 'CREATE',
            entityType: 'role',
            entityId: parsed.data.code.toUpperCase(),
            summary: `Membuat role baru "${parsed.data.name}" (${parsed.data.code.toUpperCase()})`,
            afterData: {
                code: parsed.data.code.toUpperCase(),
                name: parsed.data.name,
                description: parsed.data.description ?? null,
            },
        });

        revalidatePath('/admin/users');
        revalidatePath('/admin/roles');
        return { success: true, message: `Role "${parsed.data.name}" berhasil dibuat.` };
    } catch (error) {
        unstable_rethrow(error);
        return {
            success: false,
            message: error instanceof Error ? error.message : 'Terjadi kesalahan sistem.',
        };
    }
}

export async function updateRoleAction(
    input: { roleId: string; name: string; description?: string }
): Promise<ActionResponse> {
    try {
        const actor = await requireRoles(['ADMIN']);

        const parsed = updateRoleSchema.safeParse(input);
        if (!parsed.success) {
            return { success: false, message: parsed.error.issues[0].message };
        }

        const [updated] = await db
            .update(roles)
            .set({
                name: parsed.data.name,
                description: parsed.data.description ?? null,
            })
            .where(eq(roles.id, parsed.data.roleId))
            .returning({ id: roles.id, name: roles.name });

        if (!updated) {
            return { success: false, message: 'Role tidak ditemukan.' };
        }

        await recordAuditLog({
            actor: { id: actor.id, name: actor.fullName, email: actor.email },
            module: 'RBAC',
            action: 'UPDATE',
            entityType: 'role',
            entityId: parsed.data.roleId,
            summary: `Memperbarui role "${updated.name}"`,
            afterData: { name: parsed.data.name, description: parsed.data.description ?? null },
        });

        revalidatePath('/admin/users');
        revalidatePath('/admin/roles');
        return { success: true, message: `Role "${updated.name}" berhasil diperbarui.` };
    } catch (error) {
        unstable_rethrow(error);
        return {
            success: false,
            message: error instanceof Error ? error.message : 'Terjadi kesalahan sistem.',
        };
    }
}

export async function deleteRoleAction(
    roleId: string
): Promise<ActionResponse> {
    try {
        const actor = await requireRoles(['ADMIN']);

        const parsed = deleteRoleSchema.safeParse({ roleId });
        if (!parsed.success) {
            return { success: false, message: parsed.error.issues[0].message };
        }

        const [existing] = await db
            .select({ id: roles.id, code: roles.code, name: roles.name })
            .from(roles)
            .where(eq(roles.id, parsed.data.roleId))
            .limit(1);

        if (!existing) {
            return { success: false, message: 'Role tidak ditemukan.' };
        }

        const SYSTEM_ROLES = ['ADMIN', 'CLASS_MANAGER', 'TREASURER', 'MEMBER'];
        if (SYSTEM_ROLES.includes(existing.code)) {
            return {
                success: false,
                message: `Role sistem "${existing.code}" dilindungi dan tidak dapat dihapus.`,
            };
        }

        // Cek apakah masih digunakan
        const usersWithRole = await db
            .select({ count: count() })
            .from(userRoles)
            .where(eq(userRoles.roleId, parsed.data.roleId));

        if (usersWithRole[0]?.count > 0) {
            return {
                success: false,
                message: `Role masih digunakan oleh ${usersWithRole[0].count} pengguna. Lepaskan role terlebih dahulu.`,
            };
        }

        await db.delete(roles).where(eq(roles.id, parsed.data.roleId));

        await recordAuditLog({
            actor: { id: actor.id, name: actor.fullName, email: actor.email },
            module: 'RBAC',
            action: 'DELETE',
            entityType: 'role',
            entityId: parsed.data.roleId,
            summary: `Menghapus role "${existing.name}" (${existing.code})`,
            beforeData: { code: existing.code, name: existing.name },
        });

        revalidatePath('/admin/users');
        revalidatePath('/admin/roles');
        return { success: true, message: `Role "${existing.name}" berhasil dihapus.` };
    } catch (error) {
        unstable_rethrow(error);
        return {
            success: false,
            message: error instanceof Error ? error.message : 'Terjadi kesalahan sistem.',
        };
    }
}

export type BulkImportResult = {
    total: number;
    successCount: number;
    failedCount: number;
    errors: { row: number; email: string; reason: string }[];
};

export async function bulkImportUsersAction(
    formData: FormData
): Promise<ActionResponse & { data?: BulkImportResult }> {
    try {
        const actor = await requireRoles(['ADMIN']);

        const file = formData.get('file') as File | null;
        if (!file || file.size === 0) {
            return { success: false, message: 'File Excel (.xlsx / .xls) wajib diunggah.' };
        }

        const buffer = await file.arrayBuffer();
        const XLSX = await import('xlsx');
        const workbook = XLSX.read(buffer, { type: 'array' });

        const firstSheetName = workbook.SheetNames[0];
        if (!firstSheetName) {
            return { success: false, message: 'File Excel tidak memiliki lembar kerja (sheet).' };
        }

        const worksheet = workbook.Sheets[firstSheetName];
        const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet);

        if (rawRows.length === 0) {
            return { success: false, message: 'Tidak ada baris data yang ditemukan di sheet Excel.' };
        }

        const allDivisions = await db.select().from(divisions);
        const allRoles = await db.select().from(roles);
        const allBatches = await db.select().from(batches);

        const batchCodeMap = new Map<string, string>();
        for (const b of allBatches) {
            batchCodeMap.set(b.code.toUpperCase(), b.id);
        }

        const divisionCodeMap = new Map<string, { id: string; prefixCode: string }>();
        for (const div of allDivisions) {
            divisionCodeMap.set(div.code.toUpperCase(), { id: div.id, prefixCode: div.prefixCode });
            divisionCodeMap.set(div.name.toUpperCase(), { id: div.id, prefixCode: div.prefixCode });
        }

        const roleCodeMap = new Map<string, string>();
        for (const r of allRoles) {
            roleCodeMap.set(r.code.toUpperCase(), r.id);
        }

        const supabaseAdmin = createAdminClient();
        const year2d = String(new Date().getFullYear()).slice(-2);

        let successCount = 0;
        const errors: { row: number; email: string; reason: string }[] = [];
        const seenBarcodes = new Set<string>();

        await db.execute(
            sql`CREATE SEQUENCE IF NOT EXISTS public.isc_member_barcode_seq START 1`
        );

        for (let i = 0; i < rawRows.length; i++) {
            const rowNumber = i + 2; // header baris 1
            const row = rawRows[i];

            const fullName = String(
                row['Nama Lengkap'] ?? row['Nama'] ?? row['full_name'] ?? row['fullName'] ?? ''
            ).trim();
            const email = String(
                row['Email'] ?? row['email'] ?? ''
            ).trim().toLowerCase();
            const password = String(
                row['Password'] ?? row['password'] ?? ''
            ).trim();
            const batchRaw = String(
                row['Batch'] ?? row['batch'] ?? row['Angkatan'] ?? ''
            ).trim();
            const customBarcodeRaw = String(
                row['ID ISC'] ??
                    row['id_isc'] ??
                    row['ISC ID'] ??
                    row['Barcode ID'] ??
                    row['barcode_id'] ??
                    row['barcodeId'] ??
                    ''
            )
                .trim()
                .toUpperCase();
            const divisionRaw = String(
                row['Divisi'] ?? row['divisi'] ?? row['division'] ?? ''
            ).trim().toUpperCase();
            const rolesRaw = String(
                row['Role'] ?? row['Roles'] ?? row['role'] ?? 'MEMBER'
            ).trim();

            if (!fullName || fullName.length < 3) {
                errors.push({ row: rowNumber, email, reason: 'Nama lengkap minimal 3 karakter' });
                continue;
            }

            if (!email || !email.includes('@')) {
                errors.push({ row: rowNumber, email, reason: 'Format email tidak valid' });
                continue;
            }

            if (password.length < 6) {
                errors.push({ row: rowNumber, email, reason: 'Password wajib diisi, minimal 6 karakter' });
                continue;
            }

            // Normalisasi & validasi Batch (angka 1-2 digit di-pad jadi 2 digit; mendukung 3.5, 03-ICC, dll)
            let batch = '01';
            if (batchRaw !== '') {
                const upperBatch = batchRaw.toUpperCase();
                if (/^\d{1,2}$/.test(upperBatch)) {
                    batch = upperBatch.padStart(2, '0');
                } else if (/^[A-Z0-9][A-Z0-9._-]{0,19}$/.test(upperBatch)) {
                    batch = upperBatch;
                } else {
                    errors.push({
                        row: rowNumber,
                        email,
                        reason: 'Format batch tidak valid (contoh: 03, 3.5, 03-ICC)',
                    });
                    continue;
                }
            }

            let resolvedBatchId = batchCodeMap.get(batch) ?? null;
            if (!resolvedBatchId) {
                const [createdBatch] = await db
                    .insert(batches)
                    .values({
                        code: batch,
                        name: `Batch ${batch}`,
                    })
                    .onConflictDoNothing()
                    .returning({ id: batches.id });
                if (createdBatch) {
                    resolvedBatchId = createdBatch.id;
                    batchCodeMap.set(batch, createdBatch.id);
                } else {
                    const [foundBatch] = await db
                        .select({ id: batches.id })
                        .from(batches)
                        .where(eq(batches.code, batch))
                        .limit(1);
                    if (foundBatch) {
                        resolvedBatchId = foundBatch.id;
                        batchCodeMap.set(batch, foundBatch.id);
                    }
                }
            }

            // Validasi opsional ID ISC (jika diisi di Excel)
            if (customBarcodeRaw !== '') {
                if (!/^[A-Z0-9]{3,32}$/.test(customBarcodeRaw)) {
                    errors.push({
                        row: rowNumber,
                        email,
                        reason: 'ID ISC harus 3-32 karakter huruf/angka tanpa spasi',
                    });
                    continue;
                }
                if (seenBarcodes.has(customBarcodeRaw)) {
                    errors.push({
                        row: rowNumber,
                        email,
                        reason: `ID ISC ${customBarcodeRaw} duplikat dalam file Excel`,
                    });
                    continue;
                }
                const [existingBarcode] = await db
                    .select({ id: users.id })
                    .from(users)
                    .where(eq(users.barcodeId, customBarcodeRaw))
                    .limit(1);
                if (existingBarcode) {
                    errors.push({
                        row: rowNumber,
                        email,
                        reason: `ID ISC ${customBarcodeRaw} sudah terdaftar di sistem`,
                    });
                    continue;
                }
                seenBarcodes.add(customBarcodeRaw);
            }

            // Cek duplikasi email di database
            const [existing] = await db
                .select({ id: users.id })
                .from(users)
                .where(eq(users.email, email))
                .limit(1);

            if (existing) {
                errors.push({ row: rowNumber, email, reason: 'Email sudah terdaftar di sistem' });
                continue;
            }

            // Tentukan divisi & prefix
            let divId: string | null = null;
            let prefix = '01';
            if (divisionRaw && divisionCodeMap.has(divisionRaw)) {
                const found = divisionCodeMap.get(divisionRaw)!;
                divId = found.id;
                prefix = found.prefixCode;
            }

            // Parse roles (bisa comma-separated, misal: "MEMBER, CLASS_MANAGER")
            const targetRoleIds: string[] = [];
            const parsedRoleNames = rolesRaw
                .split(/[,;|]/)
                .map((s) => s.trim().toUpperCase())
                .filter(Boolean);

            for (const rName of parsedRoleNames) {
                if (roleCodeMap.has(rName)) {
                    targetRoleIds.push(roleCodeMap.get(rName)!);
                }
            }
            if (targetRoleIds.length === 0 && roleCodeMap.has('MEMBER')) {
                targetRoleIds.push(roleCodeMap.get('MEMBER')!);
            }

            // Buat akun di Supabase Auth
            const { data: authData, error: authErr } = await supabaseAdmin.auth.admin.createUser({
                email,
                password,
                email_confirm: true,
                user_metadata: { full_name: fullName },
            });

            if (authErr || !authData.user) {
                errors.push({
                    row: rowNumber,
                    email,
                    reason: authErr?.message ?? 'Gagal membuat akun Supabase Auth',
                });
                continue;
            }

            const newUserId = authData.user.id;

            // Generate barcode id unik jika ID ISC tidak diisi di Excel
            try {
                await db.transaction(async (tx) => {
                    const barcodeId =
                        customBarcodeRaw || (await generateUniqueBarcodeId(tx, year2d, prefix));

                    await tx
                        .insert(users)
                        .values({
                            id: newUserId,
                            email,
                            fullName,
                            barcodeId,
                            batch,
                            batchId: resolvedBatchId,
                            divisionId: divId,
                            isActive: true,
                        })
                        .onConflictDoUpdate({
                            target: users.id,
                            set: {
                                email,
                                fullName,
                                barcodeId,
                                batch,
                                batchId: resolvedBatchId,
                                divisionId: divId,
                                isActive: true,
                            },
                        });

                    if (targetRoleIds.length > 0) {
                        await tx.delete(userRoles).where(eq(userRoles.userId, newUserId));
                        await tx
                            .insert(userRoles)
                            .values(
                                targetRoleIds.map((rId) => ({
                                    userId: newUserId,
                                    roleId: rId,
                                }))
                            )
                            .onConflictDoNothing();
                    }
                });

                successCount++;
            } catch (dbErr) {
                // Rollback auth jika db gagal
                try {
                    await supabaseAdmin.auth.admin.deleteUser(newUserId);
                } catch {
                    // ignore
                }
                errors.push({
                    row: rowNumber,
                    email,
                    reason: dbErr instanceof Error ? dbErr.message : 'Gagal menyimpan ke database',
                });
            }
        }

        revalidatePath('/admin/users');

        const summary: BulkImportResult = {
            total: rawRows.length,
            successCount,
            failedCount: errors.length,
            errors,
        };

        if (successCount === 0) {
            return {
                success: false,
                message: `Gagal mengimpor ${rawRows.length} data. Periksa detail kesalahan.`,
                data: summary,
            };
        }

        await recordAuditLog({
            actor: { id: actor.id, name: actor.fullName, email: actor.email },
            module: 'USERS',
            action: 'IMPORT',
            entityType: 'user_bulk_import',
            summary: `Impor massal pengguna: ${successCount}/${rawRows.length} berhasil (${errors.length} gagal)`,
            afterData: {
                total: rawRows.length,
                successCount,
                failedCount: errors.length,
            },
        });

        return {
            success: true,
            message: `Berhasil mengimpor ${successCount} dari ${rawRows.length} pengguna.${errors.length > 0 ? ` (${errors.length} gagal)` : ''}`,
            data: summary,
        };
    } catch (error) {
        unstable_rethrow(error);
        return {
            success: false,
            message: error instanceof Error ? error.message : 'Terjadi kesalahan sistem.',
        };
    }
}

export async function recordBulkCodeExportAuditAction(input: {
    mode: 'zip' | 'print';
    content: 'card' | 'qr' | 'barcode';
    format: 'png' | 'svg' | 'pdf';
    count: number;
    targetMode: 'selected' | 'filtered';
}): Promise<ActionResponse> {
    try {
        const actor = await requireRoles(['ADMIN']);

        await recordAuditLog({
            actor: { id: actor.id, name: actor.fullName, email: actor.email },
            module: 'USERS',
            action: 'EXPORT',
            entityType: 'member_codes',
            summary: `Bulk export ${input.count} kartu/kode anggota (${input.mode.toUpperCase()} · ${input.content} · ${input.format.toUpperCase()})`,
            afterData: {
                mode: input.mode,
                content: input.content,
                format: input.format,
                count: input.count,
                targetMode: input.targetMode,
            },
        });

        return { success: true, message: 'Audit export tercatat.' };
    } catch (error) {
        unstable_rethrow(error);
        return {
            success: false,
            message: error instanceof Error ? error.message : 'Gagal mencatat audit export.',
        };
    }
}
