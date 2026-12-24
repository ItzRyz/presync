import { randomBytes } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { createAdminClient } from '@/lib/supabase/admin';
import { db } from './client';
import { roles, userRoles, users } from './schema';

/** Membuat admin pertama. Admin berikutnya ditambahkan lewat panel admin. */
async function createFirstAdmin() {
    const [rawEmail, ...nameParts] = process.argv.slice(2);
    const email = z.email().safeParse(rawEmail?.toLowerCase());
    const fullName = nameParts.join(' ').trim();
    if (!email.success || fullName.length < 3) {
        throw new Error('Pemakaian: bun run db:create-admin <email> <nama lengkap>');
    }

    const [adminRole] = await db.select({ id: roles.id }).from(roles).where(eq(roles.code, 'ADMIN'));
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
    const supabaseAdmin = createAdminClient();
    const { data, error } = await supabaseAdmin.auth.admin.createUser({
        email: email.data,
        password,
        email_confirm: true,
        user_metadata: { full_name: fullName },
    });
    if (error || !data.user) throw new Error(`Gagal membuat akun: ${error?.message}`);

    const userId = data.user.id;
    try {
        // Baris users dibuat oleh trigger on_auth_user_created.
        const [profile] = await db.select({ id: users.id }).from(users).where(eq(users.id, userId));
        if (!profile) throw new Error('Trigger akun belum terpasang. Jalankan "bun run db:setup" dulu.');
        await db.insert(userRoles).values({ userId, roleId: adminRole.id });
    } catch (err) {
        await supabaseAdmin.auth.admin.deleteUser(userId);
        throw err;
    }

    console.log(`Admin ${email.data} dibuat.\nPassword sementara: ${password}\nGanti di halaman Profil setelah masuk.`);
}

createFirstAdmin()
    .then(() => process.exit(0))
    .catch((err) => {
        console.error(err instanceof Error ? err.message : err);
        process.exit(1);
    });
