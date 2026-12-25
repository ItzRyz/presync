'use client';

import { useTransition } from 'react';
import { FileSpreadsheet } from 'lucide-react';
import { toast } from 'sonner';
import { api, send } from '@/lib/api-client';
import { wibDateKey } from '@/lib/wib';
import { Button } from '@/components/ui/button';

export function ClassRecapButton({ classId }: { classId: string }) {
    const [isPending, startTransition] = useTransition();

    function handleDownload() {
        startTransition(async () => {
            try {
                const res = await send(api.classes[':id'].recap.$get({ param: { id: classId } }));
                if (!res.success) {
                    toast.error(res.message);
                    return;
                }

                const XLSX = await import('xlsx');
                const workbook = XLSX.utils.book_new();
                res.sheets.forEach(({ name, rows }, sheetIndex) => {
                    const sheet = XLSX.utils.aoa_to_sheet(rows);
                    sheet['!cols'] = rows[0].map((_, i) => ({ wch: i === 0 ? 28 : 14 }));
                    if (sheetIndex === 0) {
                        const rateColumn = rows[0].length - 1;
                        for (let r = 1; r < rows.length; r++) {
                            const cell = sheet[XLSX.utils.encode_cell({ r, c: rateColumn })];
                            if (cell) cell.z = '0%';
                        }
                    }
                    XLSX.utils.book_append_sheet(workbook, sheet, name);
                });

                const slug = res.className.toLowerCase().replace(/[^a-z0-9]+/g, '-');
                XLSX.writeFile(workbook, `rekap-presensi-${slug}-${wibDateKey(new Date())}.xlsx`);
            } catch {
                toast.error('Gagal membuat rekap. Periksa koneksi lalu coba lagi.');
            }
        });
    }

    return (
        <Button variant="outline" size="sm" onClick={handleDownload} disabled={isPending}>
            <FileSpreadsheet className="size-3.5" aria-hidden="true" />
            {isPending ? 'Menyiapkan...' : 'Unduh Rekap Excel'}
        </Button>
    );
}
