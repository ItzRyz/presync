'use client';

import { useEffect, useId, useRef, useState } from 'react';
import type { Html5Qrcode } from 'html5-qrcode';

export type ScannedFormat = 'QR_CODE' | 'CODE_128';

type CodeScannerProps = {
    /** Dipanggil sekali per deteksi yang lolos cooldown. Scan berikutnya ditahan sampai promise selesai. */
    onScan: (code: string, format: ScannedFormat) => Promise<void> | void;
    /** Jeda minimum sebelum kode yang sama diterima lagi. */
    cooldownMs?: number;
};

const SUPPORTED_FORMAT_NAMES = new Set<string>(['QR_CODE', 'CODE_128']);

/**
 * Kamera scanner QR Code + Barcode Code 128 berbasis html5-qrcode.
 * - Library di-import dinamis karena mengakses `window`.
 * - Kamera selalu di-stop lalu `clear()` saat unmount (aman untuk Strict Mode double-mount).
 * - Deteksi beruntun dibuang lewat cooldown + flag `busy` agar tidak spam request.
 */
export function CodeScanner({ onScan, cooldownMs = 3000 }: CodeScannerProps) {
    // useId bisa mengandung karakter non-alfanumerik; aman untuk getElementById.
    const elementId = `scanner-${useId()}`;
    const [error, setError] = useState<string | null>(null);

    // Simpan callback di ref supaya kamera tidak di-restart setiap parent re-render.
    const onScanRef = useRef(onScan);
    useEffect(() => {
        onScanRef.current = onScan;
    }, [onScan]);

    const busyRef = useRef(false);
    const lastScanRef = useRef<{ code: string; at: number } | null>(null);

    useEffect(() => {
        let cancelled = false;
        let scanner: Html5Qrcode | null = null;

        const handleDecoded = async (text: string, formatName: string) => {
            if (busyRef.current || !SUPPORTED_FORMAT_NAMES.has(formatName)) return;

            const code = text.trim();
            const now = Date.now();
            const last = lastScanRef.current;
            if (last && last.code === code && now - last.at < cooldownMs) return;

            busyRef.current = true;
            lastScanRef.current = { code, at: now };
            try {
                await onScanRef.current(code, formatName as ScannedFormat);
            } finally {
                busyRef.current = false;
            }
        };

        const startPromise = (async () => {
            const { Html5Qrcode, Html5QrcodeSupportedFormats } = await import('html5-qrcode');
            if (cancelled) return;

            scanner = new Html5Qrcode(elementId, {
                formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE, Html5QrcodeSupportedFormats.CODE_128],
                verbose: false,
            });

            await scanner.start(
                { facingMode: 'environment' },
                // Kotak lebar agar barcode 1D (Code 128) muat utuh.
                { fps: 10, qrbox: { width: 300, height: 180 } },
                (decodedText, result) => {
                    void handleDecoded(decodedText, result.result.format?.formatName ?? '');
                },
                () => {
                    // Frame tanpa kode terdeteksi: normal, abaikan.
                }
            );
        })().catch((err: unknown) => {
            if (cancelled) return;
            const message = err instanceof Error ? err.message : String(err);
            setError(`Kamera tidak dapat diakses: ${message}`);
        });

        return () => {
            cancelled = true;
            // Tunggu start selesai dulu; stop() sebelum start resolve akan melempar error.
            void startPromise.then(async () => {
                if (!scanner) return;
                try {
                    if (scanner.isScanning) await scanner.stop();
                    scanner.clear();
                } catch {
                    // Kamera sudah dilepas; tidak ada yang perlu dibersihkan lagi.
                }
            });
        };
    }, [elementId, cooldownMs]);

    return (
        <div className="grid gap-2">
            <div id={elementId} className="w-full overflow-hidden rounded-md border bg-black" />
            {error && <p className="text-sm text-destructive">{error}</p>}
        </div>
    );
}
