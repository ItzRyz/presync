import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { env } from '@/env';
import { db } from './client';
import { databaseConfig } from './config';
import { divisions, roles } from './schema';
import { ensureDefaultMenusSeeded } from './seed-menus';
import { ensureDefaultSemesterSeeded } from './queries/semesters';
import { ensureDefaultBatches } from './queries/admin';

/**
 * Seed idempoten untuk 3 Divisi + 4 Role serta sequence dasar.
 * Aman dipanggil dari runtime (mis. fallback registrasi).
 */
export async function seedInitialData() {
    await db
        .insert(divisions)
        .values([
            {
                code: 'WEB_DEV',
                prefixCode: '01',
                name: 'Web Development',
                description: 'Divisi Pengembangan Aplikasi Web',
            },
            {
                code: 'UI_UX',
                prefixCode: '02',
                name: 'UI/UX',
                description: 'Divisi Desain Antarmuka & Pengalaman Pengguna',
            },
            {
                code: 'ML',
                prefixCode: '03',
                name: 'Machine Learning',
                description: 'Divisi Kecerdasan Buatan & Machine Learning',
            },
        ])
        .onConflictDoNothing();

    await db
        .insert(roles)
        .values([
            {
                code: 'ADMIN',
                name: 'Administrator',
                description: 'Akses penuh seluruh modul dan manajemen role',
            },
            {
                code: 'CLASS_MANAGER',
                name: 'Pengelola Kelas',
                description: 'Manajemen kelas, sesi pertemuan, dan scan absensi',
            },
            {
                code: 'TREASURER',
                name: 'Bendahara',
                description: 'Pencatatan uang kas masuk/keluar dan buku besar',
            },
            {
                code: 'MEMBER',
                name: 'Anggota',
                description: 'Anggota aktif pemilik kartu QR & Barcode 128',
            },
        ])
        .onConflictDoNothing();

    await db.execute(sql`CREATE SEQUENCE IF NOT EXISTS public.isc_member_barcode_seq START 1`);
    await db.execute(sql`CREATE SEQUENCE IF NOT EXISTS public.user_barcode_seq START 1`);
}

/**
 * Menjalankan DDL lengkap dari `setup_trigger.sql`:
 * - Sequence `isc_member_barcode_seq` & `user_barcode_seq`
 * - Function `public.handle_new_user()`
 * - Trigger `on_auth_user_created` pada `auth.users`
 * - View `public.vw_monthly_cash_ledger`
 */
export async function applyDatabaseTriggerAndViews() {
    const directPool = env.DIRECT_URL
        ? new Pool({
              connectionString: env.DIRECT_URL,
              max: 1,
              connectionTimeoutMillis: databaseConfig.connectionTimeout,
              ssl: databaseConfig.ssl,
          })
        : null;
    const ddlDb = directPool ? drizzle(directPool) : db;

    try {
        await ddlDb.execute(sql`
        CREATE OR REPLACE FUNCTION public.handle_new_user()
        RETURNS TRIGGER
        LANGUAGE plpgsql
        SECURITY DEFINER
        SET search_path = public
        AS $$
        DECLARE
          v_div_code    VARCHAR(20);
          v_division_id UUID;
          v_prefix_code VARCHAR(2);
          v_year_2d     TEXT;
          v_seq_3d      TEXT;
          v_barcode_id  VARCHAR(32);
          v_member_role UUID;
        BEGIN
          v_div_code := COALESCE(NEW.raw_user_meta_data->>'division_code', 'WEB_DEV');

          SELECT id, prefix_code
            INTO v_division_id, v_prefix_code
            FROM public.divisions
           WHERE code = v_div_code
           LIMIT 1;

          IF v_prefix_code IS NULL THEN
            v_prefix_code := '01';
          END IF;

          v_year_2d := TO_CHAR(NOW(), 'YY');
          v_seq_3d  := LPAD(NEXTVAL('public.isc_member_barcode_seq')::TEXT, 3, '0');
          v_barcode_id := 'ISC' || v_year_2d || v_prefix_code || v_seq_3d;

          INSERT INTO public.users (id, email, full_name, barcode_id, division_id, is_active)
          VALUES (
            NEW.id,
            NEW.email,
            COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
            v_barcode_id,
            v_division_id,
            TRUE
          )
          ON CONFLICT (id) DO NOTHING;

          SELECT id INTO v_member_role FROM public.roles WHERE code = 'MEMBER' LIMIT 1;

          IF v_member_role IS NOT NULL THEN
            INSERT INTO public.user_roles (user_id, role_id)
            VALUES (NEW.id, v_member_role)
            ON CONFLICT DO NOTHING;
          END IF;

          RETURN NEW;
        END;
        $$;
    `);

    await ddlDb.execute(sql`
        DO $$
        BEGIN
          IF EXISTS (
            SELECT 1
            FROM information_schema.tables
            WHERE table_schema = 'auth' AND table_name = 'users'
          ) THEN
            DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
            CREATE TRIGGER on_auth_user_created
              AFTER INSERT ON auth.users
              FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
          END IF;
        END
        $$;
    `);

        await ddlDb.execute(sql`
        CREATE OR REPLACE VIEW public.vw_monthly_cash_ledger AS
        SELECT
          TO_CHAR(DATE_TRUNC('month', transaction_date), 'YYYY-MM') AS month_key,
          COALESCE(SUM(CASE WHEN type = 'IN' THEN amount ELSE 0 END), 0)::INTEGER AS total_in,
          COALESCE(SUM(CASE WHEN type = 'OUT' THEN amount ELSE 0 END), 0)::INTEGER AS total_out,
          COALESCE(SUM(CASE WHEN type = 'IN' THEN amount ELSE -amount END), 0)::INTEGER AS net_change,
          COUNT(*)::INTEGER AS tx_count
        FROM public.cash_transactions
        GROUP BY DATE_TRUNC('month', transaction_date)
        ORDER BY month_key DESC;
    `);
    } finally {
        if (directPool) {
            await directPool.end();
        }
    }
}

let startupSeedPromise: Promise<void> | null = null;

/**
 * Menjalankan seed idempoten sekali saat startup server (dipanggil dari `instrumentation.ts`
 * maupun CLI `db:seed`) agar halaman tidak perlu melakukan seed check di setiap render.
 */
export function runStartupSeeds(): Promise<void> {
    if (!startupSeedPromise) {
        startupSeedPromise = (async () => {
            await seedInitialData();
            await ensureDefaultMenusSeeded();
            await ensureDefaultSemesterSeeded();
            await ensureDefaultBatches();
        })().catch((err) => {
            startupSeedPromise = null;
            throw err;
        });
    }
    return startupSeedPromise;
}

const isMainModule =
    typeof process !== 'undefined' &&
    Array.isArray(process.argv) &&
    process.argv[1]?.endsWith('seed.ts');

if (isMainModule) {
    (async () => {
        await runStartupSeeds();
        await applyDatabaseTriggerAndViews();
        console.log(
            'Seed data (3 Divisi, 4 Role, Menu RBAC, Semester Aktif, Batch) + DDL SQL berhasil dijalankan.'
        );
        process.exit(0);
    })().catch((err) => {
        console.error('Gagal menjalankan seed & DDL:', err);
        process.exit(1);
    });
}
