import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { APIError } from 'better-auth/api';
import { eq } from 'drizzle-orm';
import { env } from '@/env';
import { db } from '@/lib/db/client';
import { authAccounts, authSessions, authVerifications, users } from '@/lib/db/schema';

const DAY = 60 * 60 * 24;

// Handler HTTP better-auth sengaja tidak dipasang: semua akses lewat src/server/api.
export const auth = betterAuth({
    baseURL: env.NEXT_PUBLIC_APP_URL,
    secret: env.BETTER_AUTH_SECRET,
    database: drizzleAdapter(db, {
        provider: 'pg',
        schema: {
            user: users,
            session: authSessions,
            account: authAccounts,
            verification: authVerifications,
        },
    }),
    advanced: { database: { generateId: 'uuid' } },
    user: {
        fields: { name: 'fullName' },
        additionalFields: {
            isActive: { type: 'boolean', input: false },
            barcodeId: { type: 'string', input: false },
        },
    },
    // Akun hanya dibuat admin, lihat createAccount di lib/accounts.ts.
    // Link password dibuat di server/services/password-links.ts.
    emailAndPassword: {
        enabled: true,
        disableSignUp: true,
        minPasswordLength: 6,
        revokeSessionsOnPasswordReset: true,
    },
    session: { expiresIn: 30 * DAY, updateAge: DAY },
    databaseHooks: {
        session: {
            create: {
                before: async (session) => {
                    const [user] = await db
                        .select({ isActive: users.isActive })
                        .from(users)
                        .where(eq(users.id, session.userId));
                    if (!user?.isActive) throw new APIError('FORBIDDEN');
                },
            },
        },
    },
});
