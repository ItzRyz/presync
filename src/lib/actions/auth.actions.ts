'use server';

import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { and, count, eq, inArray, sql } from 'drizzle-orm';
import { db } from '@/lib/db';
import { divisions, roles, userRoles, users } from '@/lib/db/schema';
import { seedInitialData } from '@/lib/db/seed';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getSupabaseCookieOptions, REMEMBER_ME_COOKIE } from '@/lib/supabase/session-cookies';
import { recordAuditLog } from '@/lib/audit';
import {
    loginSchema,
    registerSchema,
    resetPasswordSchema,
    type LoginInput,
    type RegisterInput,
    type ResetPasswordInput,
} from '@/lib/validation/auth.schema';

export type ActionResponse = {
    success: boolean;
    message: string;
};

/**
 * Fallback idempoten: memastikan baris `public.users` + `public.user_roles` tersedia
 * meskipun trigger SQL `on_auth_user_created` belum sempat dijalankan,
 * sekaligus memberikan role ADMIN + MEMBER untuk pengguna pertama sistem.
 */
async function ensureUserProfileProvisioned(params: {
    userId: string;
    email: string;
    fullName: string;
    divisionCode: 'WEB_DEV' | 'UI_UX' | 'ML';
}) {
    const existingDivision = await db.query.divisions.findFirst({
        where: eq(divisions.code, params.divisionCode),
        columns: { id: true },
    });
    if (!existingDivision) {
        await seedInitialData();
    }

    await db.transaction(async (tx) => {
        const existing = await tx.query.users.findFirst({
            where: eq(users.id, params.userId),
            columns: { id: true },
        });

        const [{ totalUsers }] = await tx.select({ totalUsers: count() }).from(users);
        const isFirstUser = totalUsers === 0 || (totalUsers === 1 && Boolean(existing));

        if (!existing) {
            const division = await tx.query.divisions.findFirst({
                where: eq(divisions.code, params.divisionCode),
                columns: { id: true, prefixCode: true },
            });

            const prefix = division?.prefixCode ?? '01';
            const year2d = String(new Date().getFullYear()).slice(-2);

            await tx.execute(
                sql`CREATE SEQUENCE IF NOT EXISTS public.isc_member_barcode_seq START 1`
            );
            const seqResult = await tx.execute<{ seq: string }>(
                sql`SELECT LPAD(NEXTVAL('public.isc_member_barcode_seq')::TEXT, 3, '0') AS seq`
            );
            const seq3d = seqResult.rows[0]?.seq ?? String(totalUsers + 1).padStart(3, '0');
            const barcodeId = `ISC${year2d}${prefix}${seq3d}`;

            await tx
                .insert(users)
                .values({
                    id: params.userId,
                    email: params.email,
                    fullName: params.fullName,
                    barcodeId,
                    divisionId: division?.id ?? null,
                    isActive: true,
                })
                .onConflictDoNothing();
        }

        const targetRoleCodes = isFirstUser ? ['ADMIN', 'MEMBER'] : ['MEMBER'];
        const targetRoles = await tx
            .select({ id: roles.id })
            .from(roles)
            .where(inArray(roles.code, targetRoleCodes));

        if (targetRoles.length > 0) {
            await tx
                .insert(userRoles)
                .values(targetRoles.map((r) => ({ userId: params.userId, roleId: r.id })))
                .onConflictDoNothing();
        }
    });
}

export async function loginAction(input: LoginInput): Promise<ActionResponse> {
    const parsed = loginSchema.safeParse(input);
    if (!parsed.success) {
        return { success: false, message: parsed.error.issues[0].message };
    }

    const rememberMe = parsed.data.rememberMe ?? true;
    const cookieStore = await cookies();
    cookieStore.set(REMEMBER_ME_COOKIE, rememberMe ? 'persistent' : 'session', {
        ...getSupabaseCookieOptions(),
        httpOnly: true,
        ...(rememberMe ? { maxAge: 60 * 60 * 24 * 30 } : {}),
    });

    const supabase = await createClient({ rememberMe });
    const { data: authData, error } = await supabase.auth.signInWithPassword({
        email: parsed.data.email,
        password: parsed.data.password,
    });

    if (error) {
        return { success: false, message: 'Email atau password salah.' };
    }

    await recordAuditLog({
        actor: {
            id: authData.user?.id,
            name: (authData.user?.user_metadata?.full_name as string | undefined) ?? parsed.data.email,
            email: parsed.data.email,
        },
        module: 'AUTH',
        action: 'LOGIN',
        entityType: 'user',
        entityId: authData.user?.id,
        summary: `Login berhasil (${parsed.data.email})`,
    });

    revalidatePath('/', 'layout');
    redirect('/dashboard');
}

export async function registerAction(input: RegisterInput): Promise<ActionResponse> {
    const parsed = registerSchema.safeParse(input);
    if (!parsed.success) {
        return { success: false, message: parsed.error.issues[0].message };
    }

    const supabaseAdmin = createAdminClient();
    const { data: createdData, error: createError } = await supabaseAdmin.auth.admin.createUser({
        email: parsed.data.email,
        password: parsed.data.password,
        email_confirm: true,
        user_metadata: {
            full_name: parsed.data.fullName,
            division_code: parsed.data.divisionCode,
        },
    });

    if (createError) {
        return { success: false, message: createError.message };
    }

    if (createdData.user) {
        await ensureUserProfileProvisioned({
            userId: createdData.user.id,
            email: parsed.data.email,
            fullName: parsed.data.fullName,
            divisionCode: parsed.data.divisionCode,
        });
    }

    const supabase = await createClient();
    const { error: signInError } = await supabase.auth.signInWithPassword({
        email: parsed.data.email,
        password: parsed.data.password,
    });

    if (signInError) {
        return { success: false, message: signInError.message };
    }

    await recordAuditLog({
        actor: {
            id: createdData.user?.id,
            name: parsed.data.fullName,
            email: parsed.data.email,
        },
        module: 'AUTH',
        action: 'REGISTER',
        entityType: 'user',
        entityId: createdData.user?.id,
        summary: `Registrasi akun baru (${parsed.data.email})`,
        afterData: {
            email: parsed.data.email,
            fullName: parsed.data.fullName,
            divisionCode: parsed.data.divisionCode,
        },
    });

    revalidatePath('/', 'layout');
    redirect('/dashboard');
}

export async function resetPasswordDirectAction(
    input: ResetPasswordInput
): Promise<ActionResponse> {
    const parsed = resetPasswordSchema.safeParse(input);
    if (!parsed.success) {
        return { success: false, message: parsed.error.issues[0].message };
    }

    const normalizedBarcode = parsed.data.barcodeId.trim().toUpperCase();

    const existingUser = await db.query.users.findFirst({
        where: and(
            eq(users.email, parsed.data.email),
            eq(users.barcodeId, normalizedBarcode)
        ),
    });

    if (!existingUser) {
        return {
            success: false,
            message: 'Email dan Kode Anggota (Barcode ID) tidak cocok atau tidak terdaftar.',
        };
    }

    if (!existingUser.isActive) {
        return {
            success: false,
            message: 'Akun ini sedang dinonaktifkan. Hubungi Administrator.',
        };
    }

    const supabaseAdmin = createAdminClient();
    const { error } = await supabaseAdmin.auth.admin.updateUserById(existingUser.id, {
        password: parsed.data.newPassword,
    });

    if (error) {
        return { success: false, message: 'Gagal memperbarui password: ' + error.message };
    }

    await recordAuditLog({
        actor: {
            id: existingUser.id,
            name: existingUser.fullName,
            email: existingUser.email,
        },
        module: 'AUTH',
        action: 'RESET_PASSWORD',
        entityType: 'user',
        entityId: existingUser.id,
        summary: `Reset password langsung untuk ${existingUser.email} (${existingUser.barcodeId})`,
    });

    return { success: true, message: 'Password berhasil diperbarui. Silakan login.' };
}

export async function logoutAction(): Promise<void> {
    const supabase = await createClient();
    await supabase.auth.signOut();
    const cookieStore = await cookies();
    cookieStore.delete(REMEMBER_ME_COOKIE);
    revalidatePath('/', 'layout');
    redirect('/login');
}
