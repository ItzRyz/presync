export async function register() {
    if (process.env.NEXT_RUNTIME === 'nodejs') {
        try {
            const { runStartupSeeds } = await import('@/lib/db/seed');
            await runStartupSeeds();
        } catch (err) {
            console.warn('[StartupSeed] Gagal menjalankan seed otomatis saat startup:', err);
        }
    }
}

