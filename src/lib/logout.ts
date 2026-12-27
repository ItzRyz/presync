import { api, openFresh, send } from '@/lib/api-client';
import { syncScans } from '@/lib/scan-sync';
import { useScanStore } from '@/stores/scan-store';

export async function logout() {
    await syncScans();
    const pending = useScanStore.getState().queue.length;
    if (
        pending > 0 &&
        !window.confirm(
            `${pending} scan belum terkirim karena internet bermasalah. Tetap keluar? Scan itu tetap tersimpan di perangkat ini dan dikirim setelah pengelola masuk lagi.`
        )
    ) {
        return;
    }
    await send(api.auth.logout.$post());
    openFresh('/login');
}
