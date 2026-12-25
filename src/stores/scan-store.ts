import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ScannedFormat } from '@/components/attendance/code-scanner';

export type ScanLogEntry = { key: string; ok: boolean; message: string; format: ScannedFormat };

const MAX_LOG_ENTRIES = 10;

interface ScanStore {
    sessionId: string | null;
    log: ScanLogEntry[];
    soundEnabled: boolean;
    selectSession: (sessionId: string | null) => void;
    addLog: (entry: Omit<ScanLogEntry, 'key'>) => void;
    toggleSound: () => void;
}

/** Stasiun scan. Tetap ada saat pindah halaman; hanya pilihan suara yang disimpan di perangkat. */
export const useScanStore = create<ScanStore>()(
    persist(
        (set) => ({
            sessionId: null,
            log: [],
            soundEnabled: true,
            selectSession: (sessionId) => set({ sessionId }),
            addLog: (entry) =>
                set((state) => ({
                    log: [{ ...entry, key: crypto.randomUUID() }, ...state.log].slice(0, MAX_LOG_ENTRIES),
                })),
            toggleSound: () => set((state) => ({ soundEnabled: !state.soundEnabled })),
        }),
        { name: 'presync:scan', partialize: ({ soundEnabled }) => ({ soundEnabled }) }
    )
);
