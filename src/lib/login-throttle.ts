import { eq, lt, sql } from 'drizzle-orm';
import { db } from '@/lib/db';
import { loginAttempts } from '@/lib/db/schema';

const MAX_ATTEMPTS = 10;
export const LOGIN_WINDOW_MINUTES = 15;

/** Mencatat satu percobaan; false jika email ini sudah melewati batas. */
// shortcut: dibatasi per email, bukan per IP; tambah batas IP jika ada serangan ke banyak email.
export async function registerLoginAttempt(email: string): Promise<boolean> {
    await db
        .delete(loginAttempts)
        .where(lt(loginAttempts.startedAt, sql`now() - make_interval(mins => ${LOGIN_WINDOW_MINUTES})`));
    const [row] = await db
        .insert(loginAttempts)
        .values({ email, attempts: 1 })
        .onConflictDoUpdate({
            target: loginAttempts.email,
            set: { attempts: sql`${loginAttempts.attempts} + 1` },
        })
        .returning({ attempts: loginAttempts.attempts });
    return row.attempts <= MAX_ATTEMPTS;
}

export async function clearLoginAttempts(email: string): Promise<void> {
    await db.delete(loginAttempts).where(eq(loginAttempts.email, email));
}
