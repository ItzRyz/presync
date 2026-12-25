import { eq, lt, sql } from 'drizzle-orm';
import { db } from '@/lib/db';
import { loginAttempts } from '@/lib/db/schema';

const MAX_ATTEMPTS = 10;
export const LOGIN_WINDOW_MINUTES = 15;

/** Mencatat satu percobaan; false jika kunci ini (email, atau `reset:email`) melewati batas. */
// shortcut: dibatasi per email, bukan per IP; tambah batas IP jika ada serangan ke banyak email.
export async function registerAttempt(key: string, maxAttempts = MAX_ATTEMPTS): Promise<boolean> {
    await db
        .delete(loginAttempts)
        .where(lt(loginAttempts.startedAt, sql`now() - make_interval(mins => ${LOGIN_WINDOW_MINUTES})`));
    const [row] = await db
        .insert(loginAttempts)
        .values({ email: key, attempts: 1 })
        .onConflictDoUpdate({
            target: loginAttempts.email,
            set: { attempts: sql`${loginAttempts.attempts} + 1` },
        })
        .returning({ attempts: loginAttempts.attempts });
    return row.attempts <= maxAttempts;
}

export async function clearLoginAttempts(email: string): Promise<void> {
    await db.delete(loginAttempts).where(eq(loginAttempts.email, email));
}
