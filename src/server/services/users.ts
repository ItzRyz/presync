import { count, eq, inArray } from 'drizzle-orm';
import { db } from '@/lib/db';
import { authSessions, batches, divisions, roles, userRoles, users } from '@/lib/db/schema';
import { createAccount, setAccountPassword } from '@/lib/accounts';
import { recordAuditLog } from '@/lib/audit';
import { CACHE_KEYS, invalidateCache } from '@/lib/cache/redis';
import type {
    CodeExportInput,
    CreateRoleInput,
    CreateUserAdminInput,
    UpdateRoleInput,
    UpdateUserAdminInput,
} from '@/lib/validation/admin.schema';
import type { ActionResponse, Actor } from './types';

export async function createUserAdmin(
    actor: Actor,
    input: CreateUserAdminInput
): Promise<ActionResponse> {
    const existingEmail = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.email, input.email.toLowerCase()))
        .limit(1);

    if (existingEmail.length > 0) {
        return { success: false, message: 'Email sudah terdaftar di sistem.' };
    }

    const customBarcodeId = input.barcodeId?.trim().toUpperCase() || '';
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
    if (input.divisionId) {
        const div = await db
            .select({ prefixCode: divisions.prefixCode })
            .from(divisions)
            .where(eq(divisions.id, input.divisionId))
            .limit(1);
        if (div.length > 0) prefix = div[0].prefixCode;
    }

    await db.transaction(async (tx) => {
        const [matchedBatch] = await tx
            .select({ id: batches.id })
            .from(batches)
            .where(eq(batches.code, input.batch))
            .limit(1);
        const targetRoles = await tx
            .select({ id: roles.id })
            .from(roles)
            .where(inArray(roles.code, input.roleCodes));

        await createAccount(tx, {
            email: input.email,
            fullName: input.fullName,
            password: input.password,
            batch: input.batch,
            batchId: matchedBatch?.id,
            divisionId: input.divisionId,
            divisionPrefix: prefix,
            barcodeId: customBarcodeId,
            roleIds: targetRoles.map((role) => role.id),
        });
    });

    await recordAuditLog({
        actor: { id: actor.id, name: actor.fullName, email: actor.email },
        module: 'USERS',
        action: 'CREATE',
        entityType: 'user',
        entityId: input.email.toLowerCase(),
        summary: `Membuat pengguna baru ${input.fullName} (${input.email})`,
        afterData: {
            fullName: input.fullName,
            email: input.email.toLowerCase(),
            batch: input.batch,
            roleCodes: input.roleCodes,
        },
    });

    return { success: true, message: `Pengguna ${input.fullName} berhasil dibuat.` };
}

export async function updateUserAdmin(
    actor: Actor,
    input: UpdateUserAdminInput
): Promise<ActionResponse> {
    const [existing] = await db
        .select({ id: users.id, email: users.email, barcodeId: users.barcodeId })
        .from(users)
        .where(eq(users.id, input.userId))
        .limit(1);

    if (!existing) {
        return { success: false, message: 'Pengguna tidak ditemukan.' };
    }

    if (input.barcodeId !== existing.barcodeId) {
        const [dupBarcode] = await db
            .select({ id: users.id })
            .from(users)
            .where(eq(users.barcodeId, input.barcodeId))
            .limit(1);
        if (dupBarcode) {
            return { success: false, message: 'ID ISC sudah digunakan oleh pengguna lain.' };
        }
    }

    const normalizedEmail = input.email.toLowerCase();
    if (normalizedEmail !== existing.email) {
        const [dupEmail] = await db
            .select({ id: users.id })
            .from(users)
            .where(eq(users.email, normalizedEmail))
            .limit(1);
        if (dupEmail) {
            return { success: false, message: 'Email sudah digunakan oleh pengguna lain.' };
        }
    }

    const [matchedBatch] = await db
        .select({ id: batches.id })
        .from(batches)
        .where(eq(batches.code, input.batch))
        .limit(1);

    await db
        .update(users)
        .set({
            fullName: input.fullName,
            email: input.email.toLowerCase(),
            batch: input.batch,
            batchId: matchedBatch?.id ?? null,
            barcodeId: input.barcodeId,
            divisionId: input.divisionId ?? null,
        })
        .where(eq(users.id, input.userId));

    await recordAuditLog({
        actor: { id: actor.id, name: actor.fullName, email: actor.email },
        module: 'USERS',
        action: 'UPDATE',
        entityType: 'user',
        entityId: input.userId,
        summary: `Memperbarui data pengguna ${input.fullName} (${input.email})`,
        afterData: {
            fullName: input.fullName,
            email: input.email.toLowerCase(),
            batch: input.batch,
            barcodeId: input.barcodeId,
            divisionId: input.divisionId ?? null,
        },
    });

    await invalidateCache(
        CACHE_KEYS.barcode(existing.barcodeId),
        CACHE_KEYS.barcode(input.barcodeId)
    );
    return { success: true, message: 'Profil pengguna berhasil diperbarui.' };
}

export async function deleteUserAdmin(
    admin: Actor,
    userId: string
): Promise<ActionResponse> {
    if (admin.id === userId) {
        return {
            success: false,
            message: 'Administrator tidak dapat menghapus akunnya sendiri.',
        };
    }

    const [existing] = await db
        .select({ id: users.id, fullName: users.fullName, barcodeId: users.barcodeId })
        .from(users)
        .where(eq(users.id, userId))
        .limit(1);

    if (!existing) {
        return { success: false, message: 'Pengguna tidak ditemukan.' };
    }

    // Role, password, dan sesi ikut terhapus (cascade)
    await db.delete(users).where(eq(users.id, userId));

    await recordAuditLog({
        actor: { id: admin.id, name: admin.fullName, email: admin.email },
        module: 'USERS',
        action: 'DELETE',
        entityType: 'user',
        entityId: userId,
        summary: `Menghapus pengguna ${existing.fullName}`,
        beforeData: { fullName: existing.fullName },
    });

    await invalidateCache(CACHE_KEYS.barcode(existing.barcodeId));
    return { success: true, message: `Pengguna ${existing.fullName} berhasil dihapus.` };
}

export async function toggleUserActiveStatus(
    admin: Actor,
    targetUserId: string,
    isActive: boolean
): Promise<ActionResponse> {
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
    if (!updated.isActive) {
        await db.delete(authSessions).where(eq(authSessions.userId, targetUserId));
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
    return {
        success: true,
        message: updated.isActive
            ? `Akun ${updated.fullName} diaktifkan.`
            : `Akun ${updated.fullName} dinonaktifkan.`,
    };
}

export async function adminResetUserPassword(
    actor: Actor,
    targetUserId: string,
    newPassword: string
): Promise<ActionResponse> {
    const [existingUser] = await db
        .select({ id: users.id, fullName: users.fullName })
        .from(users)
        .where(eq(users.id, targetUserId))
        .limit(1);

    if (!existingUser) {
        return { success: false, message: 'Pengguna tidak ditemukan.' };
    }

    await db.transaction((tx) => setAccountPassword(tx, existingUser.id, newPassword));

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
}

// ==========================================
// CRUD ROLES ACTIONS
// ==========================================

export async function createRole(
    actor: Actor,
    input: CreateRoleInput
): Promise<ActionResponse> {
    const existing = await db
        .select({ id: roles.id })
        .from(roles)
        .where(eq(roles.code, input.code.toUpperCase()))
        .limit(1);

    if (existing.length > 0) {
        return { success: false, message: `Kode role "${input.code}" sudah ada.` };
    }

    await db.insert(roles).values({
        code: input.code.toUpperCase(),
        name: input.name,
        description: input.description ?? null,
    });

    await recordAuditLog({
        actor: { id: actor.id, name: actor.fullName, email: actor.email },
        module: 'RBAC',
        action: 'CREATE',
        entityType: 'role',
        entityId: input.code.toUpperCase(),
        summary: `Membuat role baru "${input.name}" (${input.code.toUpperCase()})`,
        afterData: {
            code: input.code.toUpperCase(),
            name: input.name,
            description: input.description ?? null,
        },
    });

    return { success: true, message: `Role "${input.name}" berhasil dibuat.` };
}

export async function updateRole(
    actor: Actor,
    input: UpdateRoleInput
): Promise<ActionResponse> {
    const [updated] = await db
        .update(roles)
        .set({
            name: input.name,
            description: input.description ?? null,
        })
        .where(eq(roles.id, input.roleId))
        .returning({ id: roles.id, name: roles.name });

    if (!updated) {
        return { success: false, message: 'Role tidak ditemukan.' };
    }

    await recordAuditLog({
        actor: { id: actor.id, name: actor.fullName, email: actor.email },
        module: 'RBAC',
        action: 'UPDATE',
        entityType: 'role',
        entityId: input.roleId,
        summary: `Memperbarui role "${updated.name}"`,
        afterData: { name: input.name, description: input.description ?? null },
    });

    return { success: true, message: `Role "${updated.name}" berhasil diperbarui.` };
}

export async function deleteRole(
    actor: Actor,
    roleId: string
): Promise<ActionResponse> {
    const [existing] = await db
        .select({ id: roles.id, code: roles.code, name: roles.name })
        .from(roles)
        .where(eq(roles.id, roleId))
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
        .where(eq(userRoles.roleId, roleId));

    if (usersWithRole[0]?.count > 0) {
        return {
            success: false,
            message: `Role masih digunakan oleh ${usersWithRole[0].count} pengguna. Lepaskan role terlebih dahulu.`,
        };
    }

    await db.delete(roles).where(eq(roles.id, roleId));

    await recordAuditLog({
        actor: { id: actor.id, name: actor.fullName, email: actor.email },
        module: 'RBAC',
        action: 'DELETE',
        entityType: 'role',
        entityId: roleId,
        summary: `Menghapus role "${existing.name}" (${existing.code})`,
        beforeData: { code: existing.code, name: existing.name },
    });

    return { success: true, message: `Role "${existing.name}" berhasil dihapus.` };
}

export type BulkImportResult = {
    total: number;
    successCount: number;
    failedCount: number;
    errors: { row: number; email: string; reason: string }[];
};

export async function bulkImportUsers(
    actor: Actor,
    file: File
): Promise<ActionResponse & { data?: BulkImportResult }> {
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

    let successCount = 0;
    const errors: { row: number; email: string; reason: string }[] = [];
    const seenBarcodes = new Set<string>();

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

        try {
            await db.transaction((tx) =>
                createAccount(tx, {
                    email,
                    fullName,
                    password,
                    batch,
                    batchId: resolvedBatchId,
                    divisionId: divId,
                    divisionPrefix: prefix,
                    barcodeId: customBarcodeRaw,
                    roleIds: targetRoleIds,
                })
            );
            successCount++;
        } catch (dbErr) {
            errors.push({
                row: rowNumber,
                email,
                reason: dbErr instanceof Error ? dbErr.message : 'Gagal menyimpan ke database',
            });
        }
    }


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
}

export async function recordBulkCodeExportAudit(
    actor: Actor,
    input: CodeExportInput
): Promise<ActionResponse> {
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
}
