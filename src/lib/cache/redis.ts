import { Redis } from '@upstash/redis';
import { env } from '@/env';

export const CACHE_KEYS = {
    APP_MENUS: 'presync:v2:app_menus',
    ACTIVE_SEMESTER: 'presync:v2:active_semester',
    DIVISIONS: 'presync:v2:divisions',
    BATCHES: 'presync:v2:batches',
    session: (sessionId: string) => `presync:v2:session:${sessionId}`,
    barcode: (code: string) => `presync:v2:barcode:${code}`,
    scanDedupe: (sessionId: string, code: string) =>
        `presync:v2:scan_dedupe:${sessionId}:${code}`,
} as const;

export const CACHE_TTL = {
    MASTER_DATA: 3600, // 1 jam (disertai explicit invalidation di Server Actions)
    SESSION_STATUS: 60, // 60 detik untuk status buka/tutup sesi
    MEMBER_BARCODE: 300, // 5 menit untuk lookup barcode anggota
    SCAN_DEDUPE: 3, // 3 detik untuk menahan double-tap/burst scan identik
} as const;

let cachedClient: Redis | null | undefined;

/**
 * Mengembalikan client Upstash Redis jika env terkonfigurasi, atau `null`
 * agar aplikasi tetap berjalan normal dengan fallback ke database.
 */
export function getRedisClient(): Redis | null {
    if (cachedClient !== undefined) {
        return cachedClient;
    }

    if (!env.UPSTASH_REDIS_REST_URL || !env.UPSTASH_REDIS_REST_TOKEN) {
        cachedClient = null;
        return null;
    }

    cachedClient = new Redis({
        url: env.UPSTASH_REDIS_REST_URL,
        token: env.UPSTASH_REDIS_REST_TOKEN,
    });
    return cachedClient;
}

type CacheEnvelope<T> = {
    v: T;
};

/**
 * Membaca nilai dari Redis atau menjalankan `fetcher` saat cache miss / Redis error.
 * Menggunakan envelope `{ v }` agar nilai `null` yang valid tetap bisa di-cache.
 */
export async function getOrSetCache<T>(
    key: string,
    ttlSeconds: number,
    fetcher: () => Promise<T>
): Promise<T> {
    const redis = getRedisClient();
    if (!redis) {
        return fetcher();
    }

    try {
        const hit = await redis.get<CacheEnvelope<T>>(key);
        if (hit !== null && typeof hit === 'object' && 'v' in hit) {
            return hit.v;
        }
    } catch (err) {
        console.warn(`[Cache] Gagal membaca key "${key}", fallback ke DB:`, err);
        return fetcher();
    }

    const fresh = await fetcher();

    try {
        await redis.set(key, { v: fresh } satisfies CacheEnvelope<T>, { ex: ttlSeconds });
    } catch (err) {
        console.warn(`[Cache] Gagal menyimpan key "${key}":`, err);
    }

    return fresh;
}

/**
 * Menghapus satu atau beberapa key cache setelah mutasi data.
 */
export async function invalidateCache(...keys: string[]): Promise<void> {
    const validKeys = keys.filter(Boolean);
    if (validKeys.length === 0) return;

    const redis = getRedisClient();
    if (!redis) return;

    try {
        await redis.del(...validKeys);
    } catch (err) {
        console.warn('[Cache] Gagal invalidasi cache:', validKeys, err);
    }
}

/**
 * Mengunci sementara kombinasi `(sessionId, barcode)` selama `SCAN_DEDUPE` detik
 * menggunakan `SET NX EX` agar retry kamera beruntun tidak membebani Postgres.
 * Mengembalikan `true` jika request boleh lanjut, atau `false` jika duplikat burst.
 */
export async function acquireScanDedupe(sessionId: string, code: string): Promise<boolean> {
    const redis = getRedisClient();
    if (!redis) return true;

    try {
        const result = await redis.set(CACHE_KEYS.scanDedupe(sessionId, code), 1, {
            nx: true,
            ex: CACHE_TTL.SCAN_DEDUPE,
        });
        return result === 'OK';
    } catch (err) {
        console.warn('[Cache] Gagal acquireScanDedupe, fallback ke guard DB:', err);
        return true;
    }
}

