'use client';

import { useEffect } from 'react';
import { syncScans } from '@/lib/scan-sync';
import { useScanStore } from '@/stores/scan-store';

const RETRY_MS = 15_000;

/** Mengirim sisa antrean scan dari halaman mana pun, selama pengelola masih membuka aplikasi. */
export function ScanSync() {
    useEffect(() => {
        // Tab lain memakai antrean yang sama; tanpa ini tab lama bisa menimpanya.
        const followOtherTabs = (event: StorageEvent) => {
            if (event.key === 'presync:scan') void useScanStore.persist.rehydrate();
        };
        void syncScans();
        const timer = setInterval(() => void syncScans(), RETRY_MS);
        window.addEventListener('online', syncScans);
        window.addEventListener('storage', followOtherTabs);
        return () => {
            clearInterval(timer);
            window.removeEventListener('online', syncScans);
            window.removeEventListener('storage', followOtherTabs);
        };
    }, []);
    return null;
}
