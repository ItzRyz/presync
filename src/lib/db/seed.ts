import { db } from './client';
import { divisions, roles } from './schema';
import { ensureDefaultMenusSeeded } from './seed-menus';
import { ensureDefaultSemesterSeeded } from './queries/semesters';
import { ensureDefaultBatches } from './queries/admin';

/**
 * Seed idempoten untuk 3 Divisi + 4 Role.
 * Aman dipanggil berulang.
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
        console.log(
            'Seed data (3 Divisi, 4 Role, Menu RBAC, Semester Aktif, Batch) berhasil dijalankan.'
        );
        process.exit(0);
    })().catch((err) => {
        console.error('Gagal menjalankan seed:', err);
        process.exit(1);
    });
}
