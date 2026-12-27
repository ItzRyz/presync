import { toast } from 'sonner';
import { api, send } from '@/lib/api-client';
import { useScanStore } from '@/stores/scan-store';

const SEND_TIMEOUT_MS = 15_000;

let isSyncing = false;
let sending: { id: string; done: Promise<void> } | null = null;

/** Mengirim antrean satu per satu. Berhenti saat jaringan putus; antrean tetap tersimpan. */
export async function syncScans() {
    if (isSyncing) return;
    isSyncing = true;
    try {
        for (;;) {
            const [scan] = useScanStore.getState().queue;
            if (!scan) return;

            let finish = () => {};
            sending = { id: scan.id, done: new Promise((resolve) => (finish = resolve)) };
            try {
                const response = await api.attendance.scan.$post(
                    { json: scan },
                    { init: { signal: AbortSignal.timeout(SEND_TIMEOUT_MS) } }
                );
                // Hanya jawaban pasti yang mengeluarkan scan dari antrean. Sesi login habis, gangguan
                // server, atau halaman login Wi-Fi dicoba lagi nanti.
                if (response.status >= 500) useScanStore.getState().postponeScan(scan.id);
                if (![200, 400, 404].includes(response.status)) return;
                const result = await response.json();
                useScanStore.getState().finishScan(scan, result);
                if (!result.success) toast.error(result.message);
            } catch {
                return;
            } finally {
                sending = null;
                finish();
            }
        }
    } finally {
        isSyncing = false;
    }
}

/** Membatalkan scan, baik yang masih di antrean maupun yang sudah sampai di server. */
export async function cancelScan(attendanceId: string, fullName: string) {
    if (sending?.id === attendanceId) await sending.done;
    const { queue, removeScan } = useScanStore.getState();
    const isQueued = queue.some((scan) => scan.id === attendanceId);
    const result = isQueued
        ? { success: true, message: `Absensi ${fullName} dibatalkan.` }
        : await send(api.attendance[':id'].cancel.$post({ param: { id: attendanceId } }));
    if (result.success) removeScan(attendanceId);
    return result;
}
