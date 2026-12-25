import { randomBytes } from 'node:crypto';
import { isAPIError } from 'better-auth/api';
import { and, eq, like, sql } from 'drizzle-orm';
import { env } from '@/env';
import { recordAuditLog } from '@/lib/audit';
import { auth } from '@/lib/auth';
import { db } from '@/lib/db';
import { authAccounts, authVerifications, users } from '@/lib/db/schema';
import { runInBackground, sendEmails, type Email } from '@/lib/email';
import { registerAttempt } from '@/lib/login-throttle';
import type { SetPasswordInput } from '@/lib/validation/auth.schema';
import type { ActionResponse, Actor } from './types';

const HOUR = 60 * 60 * 1000;
const LINK_LIFETIME = { invite: 7 * 24 * HOUR, reset: HOUR };
// Awalan yang dipakai better-auth untuk token reset password.
const TOKEN_PREFIX = 'reset-password:';

type LinkKind = keyof typeof LINK_LIFETIME;

/** Membuat link sekali pakai untuk mengisi password. Link lama milik akun ini langsung hangus. */
export async function createPasswordLink(userId: string, kind: LinkKind): Promise<string> {
    const token = randomBytes(32).toString('base64url');
    await db.transaction(async (tx) => {
        await tx
            .delete(authVerifications)
            .where(
                and(
                    eq(authVerifications.value, userId),
                    like(authVerifications.identifier, `${TOKEN_PREFIX}%`)
                )
            );
        await tx.insert(authVerifications).values({
            identifier: TOKEN_PREFIX + token,
            value: userId,
            expiresAt: new Date(Date.now() + LINK_LIFETIME[kind]),
        });
    });
    return `${env.NEXT_PUBLIC_APP_URL.replace(/\/$/, '')}/reset-password?token=${token}`;
}

export function passwordLinkEmail(
    kind: LinkKind,
    user: { fullName: string; email: string },
    url: string
): Email {
    if (kind === 'invite') {
        return {
            to: user.email,
            subject: 'Akun PreSync Anda sudah dibuat',
            paragraphs: [
                `Halo ${user.fullName},`,
                'Pengurus ISC sudah membuatkan akun PreSync untuk Anda. Buat password lewat tombol di bawah. Link berlaku 7 hari dan hanya bisa dipakai sekali.',
            ],
            action: { label: 'Buat password', url },
        };
    }
    return {
        to: user.email,
        subject: 'Ganti password PreSync',
        paragraphs: [
            `Halo ${user.fullName},`,
            'Kami menerima permintaan untuk mengganti password akun Anda. Link berlaku 1 jam dan hanya bisa dipakai sekali.',
            'Jika Anda tidak memintanya, abaikan email ini. Password Anda tidak berubah.',
        ],
        action: { label: 'Ganti password', url },
    };
}

export function notifyPasswordChanged(user: { fullName: string; email: string }) {
    runInBackground(() =>
        sendEmails([
            {
                to: user.email,
                subject: 'Password PreSync Anda diganti',
                paragraphs: [
                    `Halo ${user.fullName},`,
                    'Password akun Anda baru saja diganti, dan perangkat lain sudah dikeluarkan.',
                    'Jika bukan Anda yang melakukannya, segera hubungi pengurus ISC.',
                ],
            },
        ])
    );
}

/** Link dari admin: undangan jika akun belum punya password, selain itu link reset. */
export async function createPasswordLinkByAdmin(
    actor: Actor,
    userId: string
): Promise<ActionResponse & { link?: string }> {
    const [user] = await db
        .select({
            fullName: users.fullName,
            email: users.email,
            isActive: users.isActive,
            password: authAccounts.password,
        })
        .from(users)
        .innerJoin(authAccounts, eq(authAccounts.userId, users.id))
        .where(eq(users.id, userId));
    if (!user) return { success: false, message: 'Pengguna tidak ditemukan.' };
    if (!user.isActive) return { success: false, message: 'Aktifkan akun ini terlebih dahulu.' };

    const kind = user.password ? 'reset' : 'invite';
    const link = await createPasswordLink(userId, kind);
    const sent = await sendEmails([passwordLinkEmail(kind, user, link)]);

    await recordAuditLog({
        actor: { id: actor.id, name: actor.fullName, email: actor.email },
        module: 'AUTH',
        action: 'RESET_PASSWORD',
        entityType: 'user',
        entityId: userId,
        summary: `Membuat link ${kind === 'invite' ? 'undangan' : 'reset password'} untuk ${user.fullName}`,
    });
    return {
        success: true,
        message: sent ? `Link dikirim ke ${user.email}.` : 'Link dibuat. Salin dan kirim ke anggota.',
        link,
    };
}

/** Balasannya selalu sama, supaya orang tidak bisa menebak email yang terdaftar. */
export async function requestPasswordReset(rawEmail: string): Promise<ActionResponse> {
    const email = rawEmail.toLowerCase();
    runInBackground(async () => {
        if (!(await registerAttempt(`reset:${email}`, 3))) return;
        const [user] = await db
            .select({ id: users.id, fullName: users.fullName, email: users.email, isActive: users.isActive })
            .from(users)
            .where(eq(users.email, email));
        if (!user?.isActive) return;
        await sendEmails([passwordLinkEmail('reset', user, await createPasswordLink(user.id, 'reset'))]);
    });
    return {
        success: true,
        message: 'Jika email ini terdaftar, link untuk mengganti password sudah dikirim.',
    };
}

export async function setPasswordWithToken(input: SetPasswordInput): Promise<ActionResponse> {
    const invalid = {
        success: false,
        message: 'Link tidak berlaku atau sudah kedaluwarsa. Minta link baru.',
    };
    const [user] = await db
        .select({ id: users.id, fullName: users.fullName, email: users.email, isActive: users.isActive })
        .from(authVerifications)
        .innerJoin(users, eq(authVerifications.value, sql`${users.id}::text`))
        .where(eq(authVerifications.identifier, TOKEN_PREFIX + input.token));
    if (!user?.isActive) return invalid;

    try {
        await auth.api.resetPassword({
            body: { token: input.token, newPassword: input.newPassword },
        });
    } catch (error) {
        if (isAPIError(error)) return invalid;
        throw error;
    }

    await recordAuditLog({
        actor: { id: user.id, name: user.fullName, email: user.email },
        module: 'AUTH',
        action: 'PASSWORD_CHANGE',
        entityType: 'user',
        entityId: user.id,
        summary: `Mengisi password lewat link (${user.email})`,
    });
    notifyPasswordChanged(user);
    return { success: true, message: 'Password tersimpan. Silakan masuk.' };
}
