import { randomBytes } from 'node:crypto';
import { eq, inArray } from 'drizzle-orm';
import { z } from 'zod';
import { createAccount } from '@/lib/accounts';
import { db } from './client';
import { roles, userRoles } from './schema';

/** Membuat admin pertama. Admin berikutnya ditambahkan lewat panel admin. */
async function createFirstAdmin() {
    const [rawEmail, ...nameParts] = process.argv.slice(2);
    const email = z.email().safeParse(rawEmail?.toLowerCase());
    const fullName = nameParts.join(' ').trim();
    if (!email.success || fullName.length < 3) {
        throw new Error('Pemakaian: bun run db:create-admin <email> <nama lengkap>');
    }

    const defaultRoles = await db
        .select({ id: roles.id, code: roles.code })
        .from(roles)
        .where(inArray(roles.code, ['ADMIN', 'MEMBER']));
    const adminRole = defaultRoles.find((role) => role.code === 'ADMIN');
    if (!adminRole) throw new Error('Role ADMIN belum ada. Jalankan "bun run db:setup" dulu.');

    const existingAdmins = await db
        .select({ userId: userRoles.userId })
        .from(userRoles)
        .where(eq(userRoles.roleId, adminRole.id))
        .limit(1);
    if (existingAdmins.length > 0) {
        throw new Error('Admin sudah ada. Tambahkan admin lain lewat panel admin.');
    }

    const password = randomBytes(12).toString('base64url');
    await db.transaction((tx) =>
        createAccount(tx, {
            email: email.data,
            fullName,
            password,
            roleIds: defaultRoles.map((role) => role.id),
        })
    );

    console.log(`Admin ${email.data} dibuat.\nPassword sementara: ${password}\nGanti di halaman Profil setelah masuk.`);
}

createFirstAdmin()
    .then(() => process.exit(0))
    .catch((err) => {
        console.error(err instanceof Error ? err.message : err);
        process.exit(1);
    });
