'use client';

import { useRef, useState } from 'react';
import Barcode from 'react-barcode';
import { Download, FileArchive, Printer, QrCode } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { toast } from 'sonner';
import { api, send } from '@/lib/api-client';
import {
    buildBulkZipBlob,
    buildCombinedCardSvg,
    printCardsGrid,
    triggerBlobDownload,
    type ExportableMember,
    type ExportContentMode,
    type ExportFileFormat,
} from '@/lib/export/member-code-export';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';

type BulkExportCodesDialogProps = {
    selectedUsers: ExportableMember[];
    filteredUsers: ExportableMember[];
};

const CONTENT_ITEMS: { value: ExportContentMode; label: string }[] = [
    { value: 'card', label: 'Kartu Gabungan (Nama, Divisi, Batch, QR, Barcode)' },
    { value: 'qr', label: 'QR Code saja' },
    { value: 'barcode', label: 'Barcode 128 saja' },
];

const FORMAT_ITEMS: { value: ExportFileFormat; label: string }[] = [
    { value: 'png', label: 'PNG (Gambar Siap Pakai)' },
    { value: 'svg', label: 'SVG (Vektor Tajam)' },
];

export function BulkExportCodesDialog({
    selectedUsers,
    filteredUsers,
}: BulkExportCodesDialogProps) {
    const [open, setOpen] = useState(false);
    const [targetMode, setTargetMode] = useState<'selected' | 'filtered'>(
        selectedUsers.length > 0 ? 'selected' : 'filtered'
    );
    const [contentMode, setContentMode] = useState<ExportContentMode>('card');
    const [fileFormat, setFileFormat] = useState<ExportFileFormat>('png');
    const [isBusy, setIsBusy] = useState(false);
    const [progressText, setProgressText] = useState<string | null>(null);
    const offscreenRef = useRef<HTMLDivElement>(null);

    const activeTargetMode =
        targetMode === 'selected' && selectedUsers.length === 0 ? 'filtered' : targetMode;
    const targets = activeTargetMode === 'selected' ? selectedUsers : filteredUsers;

    function handleOpenChange(nextOpen: boolean) {
        setOpen(nextOpen);
        if (nextOpen) {
            setTargetMode(selectedUsers.length > 0 ? 'selected' : 'filtered');
            setProgressText(null);
        }
    }

    function collectRenderedItems() {
        const root = offscreenRef.current;
        if (!root) return [];

        const collected: Array<{
            member: ExportableMember;
            qrSvg: SVGSVGElement;
            barcodeSvg: SVGSVGElement;
        }> = [];

        for (const member of targets) {
            const node = root.querySelector(`[data-export-user="${member.id}"]`);
            const qrSvg = node?.querySelector('[data-role="qr"] svg') as SVGSVGElement | null;
            const barcodeSvg = node?.querySelector(
                '[data-role="barcode"] svg'
            ) as SVGSVGElement | null;

            if (qrSvg && barcodeSvg) {
                collected.push({ member, qrSvg, barcodeSvg });
            }
        }

        return collected;
    }

    async function handleBulkZip() {
        if (targets.length === 0) {
            toast.error('Tidak ada anggota untuk di-export.');
            return;
        }

        const items = collectRenderedItems();
        if (items.length === 0) {
            toast.error('Elemen QR/Barcode belum siap. Coba lagi sebentar.');
            return;
        }

        setIsBusy(true);
        setProgressText(`Memproses 0 / ${items.length}...`);

        try {
            const zipBlob = await buildBulkZipBlob(items, contentMode, fileFormat, (done, total) => {
                setProgressText(`Memproses ${done} / ${total}...`);
            });
            const dateTag = new Date().toISOString().slice(0, 10);
            triggerBlobDownload(
                zipBlob,
                `PreSync_Codes_${contentMode}_${fileFormat}_${dateTag}.zip`
            );

            await send(api.admin.users['code-exports'].$post({ json: {
                mode: 'zip',
                content: contentMode,
                format: fileFormat,
                count: items.length,
                targetMode: activeTargetMode,
            } }));

            toast.success(`Berhasil mengunduh ZIP berisi ${items.length} file.`);
            setOpen(false);
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Gagal membuat file ZIP.');
        } finally {
            setIsBusy(false);
            setProgressText(null);
        }
    }

    async function handleBulkPrint() {
        if (targets.length === 0) {
            toast.error('Tidak ada anggota untuk dicetak.');
            return;
        }

        const items = collectRenderedItems();
        if (items.length === 0) {
            toast.error('Elemen kartu belum siap dicetak.');
            return;
        }

        setIsBusy(true);
        setProgressText(`Menyiapkan ${items.length} kartu untuk dicetak...`);

        try {
            const svgCards = items.map(({ member, qrSvg, barcodeSvg }) =>
                buildCombinedCardSvg(qrSvg, barcodeSvg, member)
            );
            printCardsGrid(svgCards, `Kartu Anggota PreSync (${items.length} Anggota)`);

            await send(api.admin.users['code-exports'].$post({ json: {
                mode: 'print',
                content: 'card',
                format: 'pdf',
                count: items.length,
                targetMode: activeTargetMode,
            } }));
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Gagal membuka lembar cetak.');
        } finally {
            setIsBusy(false);
            setProgressText(null);
        }
    }

    return (
        <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogTrigger
                render={
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-9 gap-1.5 text-xs"
                    />
                }
            >
                <QrCode className="size-3.5" aria-hidden="true" />
                Export QR &amp; Barcode
                {selectedUsers.length > 0 && (
                    <span className="rounded bg-primary/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-primary">
                        {selectedUsers.length}
                    </span>
                )}
            </DialogTrigger>

            <DialogContent className="sm:max-w-lg">
                <DialogHeader>
                    <DialogTitle>Bulk Export QR Code &amp; Barcode</DialogTitle>
                    <DialogDescription>
                        Unduh arsip ZIP (`ID Barcode_Nama_Divisi_Batch`) atau cetak grid A4 untuk seluruh anggota terpilih.
                    </DialogDescription>
                </DialogHeader>

                <div className="grid gap-4 py-2">
                    <div className="grid gap-1.5">
                        <Label>Target Anggota</Label>
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                            <Button
                                type="button"
                                variant={activeTargetMode === 'selected' ? 'default' : 'outline'}
                                size="sm"
                                disabled={selectedUsers.length === 0 || isBusy}
                                onClick={() => setTargetMode('selected')}
                                className="justify-start text-xs"
                            >
                                Hanya yang dipilih ({selectedUsers.length})
                            </Button>
                            <Button
                                type="button"
                                variant={activeTargetMode === 'filtered' ? 'default' : 'outline'}
                                size="sm"
                                disabled={filteredUsers.length === 0 || isBusy}
                                onClick={() => setTargetMode('filtered')}
                                className="justify-start text-xs"
                            >
                                Semua sesuai filter ({filteredUsers.length})
                            </Button>
                        </div>
                    </div>

                    <div className="grid gap-1.5">
                        <Label>Konten File ZIP</Label>
                        <Select
                            value={contentMode}
                            onValueChange={(val) => {
                                if (val) setContentMode(val as ExportContentMode);
                            }}
                            items={CONTENT_ITEMS}
                        >
                            <SelectTrigger className="w-full text-xs">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                {CONTENT_ITEMS.map((item) => (
                                    <SelectItem key={item.value} value={item.value}>
                                        {item.label}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="grid gap-1.5">
                        <Label>Format File ZIP</Label>
                        <Select
                            value={fileFormat}
                            onValueChange={(val) => {
                                if (val) setFileFormat(val as ExportFileFormat);
                            }}
                            items={FORMAT_ITEMS}
                        >
                            <SelectTrigger className="w-full text-xs">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                {FORMAT_ITEMS.map((item) => (
                                    <SelectItem key={item.value} value={item.value}>
                                        {item.label}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>

                    {progressText && (
                        <p className="rounded-lg bg-muted px-3 py-2 text-xs font-medium text-foreground">
                            {progressText}
                        </p>
                    )}
                </div>

                {/* Offscreen render container hanya saat dialog terbuka */}
                {open && (
                    <div
                        ref={offscreenRef}
                        aria-hidden="true"
                        className="pointer-events-none fixed -left-[9999px] -top-[9999px] opacity-0"
                    >
                        {targets.map((member) => (
                            <div key={member.id} data-export-user={member.id}>
                                <div data-role="qr">
                                    <QRCodeSVG
                                        value={member.barcodeId}
                                        size={180}
                                        level="M"
                                        marginSize={1}
                                        bgColor="#ffffff"
                                        fgColor="#111827"
                                    />
                                </div>
                                <div data-role="barcode">
                                    <Barcode
                                        value={member.barcodeId}
                                        format="CODE128"
                                        height={56}
                                        width={1.9}
                                        fontSize={13}
                                        margin={4}
                                        background="#ffffff"
                                        lineColor="#111827"
                                    />
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                <DialogFooter className="flex-col gap-2 sm:flex-row sm:justify-between">
                    <Button
                        type="button"
                        variant="outline"
                        disabled={isBusy || targets.length === 0}
                        onClick={handleBulkPrint}
                        className="gap-1.5"
                    >
                        <Printer className="size-4" aria-hidden="true" />
                        Cetak / PDF Grid A4
                    </Button>
                    <Button
                        type="button"
                        disabled={isBusy || targets.length === 0}
                        onClick={handleBulkZip}
                        className="gap-1.5"
                    >
                        {isBusy ? (
                            <Download className="size-4 animate-pulse" aria-hidden="true" />
                        ) : (
                            <FileArchive className="size-4" aria-hidden="true" />
                        )}
                        {isBusy ? 'Memproses...' : `Download ZIP (${targets.length})`}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
