import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ScannedFormat } from '@/components/attendance/code-scanner';
import type { ScanAttendanceResponse, ScanResult } from '@/server/services/attendance';

export type ScanLogEntry = { key: string; ok: boolean; message: string; format?: ScannedFormat };

export interface QueuedScan {
    /** Menjadi ID absensi di server, jadi pengiriman ulang tidak membuat catatan ganda. */
    id: string;
    sessionId: string;
    code: string;
    format: ScannedFormat;
    scannedAt: string;
}

const MAX_LOG_ENTRIES = 10;

interface ScanStore {
    sessionId: string | null;
    log: ScanLogEntry[];
    lastScan: ScanResult | null;
    /** Scan yang sudah diterima di perangkat ini: ID absensi ke `sesi:anggota`. */
    accepted: Record<string, string>;
    queue: QueuedScan[];
    soundEnabled: boolean;
    selectSession: (sessionId: string | null) => void;
    setLastScan: (lastScan: ScanResult | null) => void;
    addLog: (entry: Omit<ScanLogEntry, 'key'>) => void;
    toggleSound: () => void;
    /** `known` diisi jika anggotanya ada di data perangkat, supaya hasilnya langsung tampil. */
    addScan: (scan: QueuedScan, known: { result: ScanResult; message: string } | null) => void;
    finishScan: (scan: QueuedScan, response: ScanAttendanceResponse) => void;
    postponeScan: (id: string) => void;
    removeScan: (id: string) => void;
}

const withLog = (log: ScanLogEntry[], entry: Omit<ScanLogEntry, 'key'>) =>
    [{ ...entry, key: crypto.randomUUID() }, ...log].slice(0, MAX_LOG_ENTRIES);

const without = (accepted: Record<string, string>, id: string) =>
    Object.fromEntries(Object.entries(accepted).filter(([key]) => key !== id));

/** Stasiun scan. Antrean dan pilihan suara disimpan di perangkat; sisanya hanya selama tab terbuka. */
export const useScanStore = create<ScanStore>()(
    persist(
        (set) => ({
            sessionId: null,
            log: [],
            lastScan: null,
            accepted: {},
            queue: [],
            soundEnabled: true,
            selectSession: (sessionId) => set({ sessionId }),
            setLastScan: (lastScan) => set({ lastScan }),
            addLog: (entry) => set((state) => ({ log: withLog(state.log, entry) })),
            toggleSound: () => set((state) => ({ soundEnabled: !state.soundEnabled })),
            addScan: (scan, known) =>
                set((state) => ({
                    queue: [...state.queue, scan],
                    lastScan: known?.result ?? null,
                    ...(known && {
                        accepted: { ...state.accepted, [scan.id]: `${scan.sessionId}:${known.result.memberId}` },
                        log: withLog(state.log, { ok: true, message: known.message, format: scan.format }),
                    }),
                })),
            finishScan: (scan, response) =>
                set((state) => {
                    const queue = state.queue.filter(({ id }) => id !== scan.id);
                    if (!response.success) {
                        return {
                            queue,
                            accepted: without(state.accepted, scan.id),
                            log: withLog(state.log, { ok: false, message: response.message, format: scan.format }),
                            lastScan: state.lastScan?.attendanceId === scan.id ? null : state.lastScan,
                        };
                    }
                    // Sudah ditampilkan saat di-scan.
                    if (state.accepted[scan.id]) return { queue };
                    return {
                        queue,
                        accepted: { ...state.accepted, [scan.id]: `${scan.sessionId}:${response.scan.memberId}` },
                        log: withLog(state.log, { ok: true, message: response.message, format: scan.format }),
                        lastScan: response.scan,
                    };
                }),
            postponeScan: (id) =>
                set(({ queue }) => ({
                    queue: [...queue.filter((scan) => scan.id !== id), ...queue.filter((scan) => scan.id === id)],
                })),
            removeScan: (id) =>
                set((state) => ({
                    queue: state.queue.filter((scan) => scan.id !== id),
                    accepted: without(state.accepted, id),
                })),
        }),
        {
            name: 'presync:scan',
            partialize: ({ soundEnabled, queue }) => ({ soundEnabled, queue }),
        }
    )
);
