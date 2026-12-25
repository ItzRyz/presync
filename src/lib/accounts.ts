import { UserError } from '@/lib/errors';
import { hashPassword } from 'better-auth/crypto';
import { eq, sql } from 'drizzle-orm';
import type { DbTransaction } from '@/lib/db/cash-ledger';
import { authAccounts, userRoles, users } from '@/lib/db/schema';

export interface NewAccount {
    email: string;
    fullName: string;
    /** Kosong berarti akun belum aktif sampai pemiliknya membuat password lewat link undangan. */
    password?: string;
    batch?: string;
    batchId?: string | null;
    divisionId?: string | null;
    /** Kode 2 digit divisi untuk ID ISC otomatis. */
    divisionPrefix?: string;
    /** Dibuat otomatis jika kosong. */
    barcodeId?: string;
    roleIds: string[];
}

async function generateUniqueBarcodeId(tx: DbTransaction, prefix: string): Promise<string> {
    const year2d = String(new Date().getFullYear()).slice(-2);
    for (let attempt = 0; attempt < 20; attempt++) {
        const result = await tx.execute<{ seq: string }>(
            sql`SELECT nextval('public.isc_member_barcode_seq')::text AS seq`
        );
        const candidate = `ISC${year2d}${prefix}${result.rows[0].seq.padStart(3, '0')}`;
        const existing = await tx
            .select({ id: users.id })
            .from(users)
            .where(eq(users.barcodeId, candidate))
            .limit(1);
        if (existing.length === 0) return candidate;
    }
    throw new UserError('Gagal menghasilkan ID ISC unik setelah beberapa percobaan.');
}

/** Membuat profil, password, dan role sekaligus; batal semua jika satu gagal. */
export async function createAccount(tx: DbTransaction, account: NewAccount): Promise<string> {
    const password = account.password ? await hashPassword(account.password) : null;
    const barcodeId =
        account.barcodeId || (await generateUniqueBarcodeId(tx, account.divisionPrefix ?? '01'));

    const [user] = await tx
        .insert(users)
        .values({
            email: account.email.toLowerCase(),
            fullName: account.fullName,
            barcodeId,
            batch: account.batch,
            batchId: account.batchId,
            divisionId: account.divisionId,
        })
        .returning({ id: users.id });

    await tx
        .insert(authAccounts)
        .values({ userId: user.id, accountId: user.id, providerId: 'credential', password });

    if (account.roleIds.length > 0) {
        await tx
            .insert(userRoles)
            .values(account.roleIds.map((roleId) => ({ userId: user.id, roleId })))
            .onConflictDoNothing();
    }
    return user.id;
}
