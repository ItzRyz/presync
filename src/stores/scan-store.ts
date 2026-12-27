import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ScannedFormat } from '@/components/attendance/code-scanner';
import type { ScanResult } from '@/server/services/attendance';

export type ScanLogEntry = { key: string; ok: boolean; message: string; format?: ScannedFormat };

const MAX_LOG_ENTRIES = 10;

interface ScanStore {
    sessionId: string | null;
    log: ScanLogEntry[];
    lastScan: ScanResult | null;
    soundEnabled: boolean;
    selectSession: (sessionId: string | null) => void;
    setLastScan: (lastScan: ScanResult | null) => void;
    addLog: (entry: Omit<ScanLogEntry, 'key'>) => void;
    toggleSound: () => void;
}

/** Stasiun scan. Tetap ada saat pindah halaman; hanya pilihan suara yang disimpan di perangkat. */
export const useScanStore = create<ScanStore>()(
    persist(
        (set) => ({
            sessionId: null,
            log: [],
            lastScan: null,
            soundEnabled: true,
            selectSession: (sessionId) => set({ sessionId }),
            setLastScan: (lastScan) => set({ lastScan }),
            addLog: (entry) =>
                set((state) => ({
                    log: [{ ...entry, key: crypto.randomUUID() }, ...state.log].slice(0, MAX_LOG_ENTRIES),
                })),
            toggleSound: () => set((state) => ({ soundEnabled: !state.soundEnabled })),
        }),
        { name: 'presync:scan', partialize: ({ soundEnabled }) => ({ soundEnabled }) }
    )
);
