import { useEffect, useRef } from 'react';
import { api, send } from '@/lib/api-client';
import type { RosterMember } from '@/server/services/attendance';

/** Data anggota dan foto untuk scan tanpa internet. Berada di memori selama halaman scan terbuka. */
export function useRoster() {
    const roster = useRef(new Map<string, RosterMember>());
    // Selisih jam server dan perangkat, supaya status terlambat tidak bergantung pada jam HP.
    const clockOffset = useRef(0);

    useEffect(() => {
        let isActive = true;
        async function load() {
            const res = await send(api.attendance.roster.$get());
            if (!isActive || !res.success) return;
            clockOffset.current = res.serverTime - Date.now();
            roster.current = new Map(res.members.map((member) => [member.barcodeId, member]));

            // Mengisi cache browser, sehingga <img> tetap tampil saat offline.
            const urls = res.members
                .filter((member) => member.photoVersion !== null)
                .map((member) => `/api/members/${member.id}/photo?v=${member.photoVersion}`);
            const loadNext = async () => {
                for (let url = urls.pop(); url && isActive; url = urls.pop()) {
                    await fetch(url).then((r) => r.arrayBuffer()).catch(() => {});
                }
            };
            await Promise.all(Array.from({ length: 4 }, loadNext));
        }
        void load();
        window.addEventListener('online', load);
        return () => {
            isActive = false;
            window.removeEventListener('online', load);
        };
    }, []);

    return { roster, clockOffset };
}
