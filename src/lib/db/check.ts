import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { env } from '@/env';
import { db } from './client';
import { databaseConfig } from './config';

async function checkDatabasePooling() {
    const poolUrl = new URL(env.DATABASE_URL);
    console.log(
        `[db:check] Pooler target: ${poolUrl.hostname}:${poolUrl.port || '5432'} (max=${databaseConfig.maxConnections})`
    );

    const start = Date.now();
    await db.transaction(async (tx) => {
        await tx.execute(sql`SELECT 1 AS ok`);
        // Uji kompatibilitas transaction-level advisory lock pada Transaction Pooler (6543)
        await tx.execute(sql`SELECT pg_advisory_xact_lock(998877665)`);
    });
    console.log(
        `[db:check] Pooler query + pg_advisory_xact_lock OK (${Date.now() - start}ms)`
    );

    if (env.DIRECT_URL) {
        const directUrl = new URL(env.DIRECT_URL);
        console.log(
            `[db:check] Direct target: ${directUrl.hostname}:${directUrl.port || '5432'}`
        );
        const directPool = new Pool({
            connectionString: env.DIRECT_URL,
            max: 1,
            connectionTimeoutMillis: databaseConfig.connectionTimeout,
            ssl: databaseConfig.ssl,
        });
        try {
            const directDb = drizzle(directPool);
            const directStart = Date.now();
            await directDb.execute(sql`SELECT 1 AS ok`);
            console.log(`[db:check] DIRECT_URL OK (${Date.now() - directStart}ms)`);
        } finally {
            await directPool.end();
        }
    } else {
        console.log('[db:check] DIRECT_URL tidak diset (menggunakan DATABASE_URL).');
    }
}

checkDatabasePooling()
    .then(() => {
        process.exit(0);
    })
    .catch((err) => {
        console.error('[db:check] Gagal memverifikasi koneksi database:', err);
        process.exit(1);
    });

