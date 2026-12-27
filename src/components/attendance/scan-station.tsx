'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { toast } from 'sonner';
import { api, send } from '@/lib/api-client';
import { CodeScanner, type ScannedFormat } from '@/components/attendance/code-scanner';
import { ScanResultCard } from '@/components/attendance/scan-result-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { soundEffects } from '@/lib/sound';
import { useScanStore } from '@/stores/scan-store';

export type OpenSessionOption = { id: string; label: string };

export function ScanStation({
    sessions,
    initialSessionId,
}: {
    sessions: OpenSessionOption[];
    initialSessionId?: string;
}) {
    const {
        sessionId: selectedId,
        log,
        lastScan,
        soundEnabled,
        selectSession,
        setLastScan,
        addLog,
        toggleSound,
    } = useScanStore();
    // Sesi yang dipilih sebelumnya bisa saja sudah ditutup.
    const sessionId = sessions.some((s) => s.id === selectedId) ? selectedId : (sessions[0]?.id ?? null);
    const scannerRef = useRef<HTMLDivElement>(null);
    const [hasCamera, setHasCamera] = useState(false);
    const [isTakingPhoto, setIsTakingPhoto] = useState(false);
    const [manualCode, setManualCode] = useState('');
    const [isSubmittingCode, setIsSubmittingCode] = useState(false);
    const [scanStatus, setScanStatus] = useState<'idle' | 'success' | 'error'>('idle');
    const sessionItems = sessions.map((s) => ({ value: s.id, label: s.label }));

    // Link "Scan Presensi" dari halaman kelas mengalahkan pilihan sebelumnya.
    useEffect(() => {
        if (initialSessionId) selectSession(initialSessionId);
    }, [initialSessionId, selectSession]);

    const handleToggleSound = () => {
        toggleSound();
        if (!soundEnabled) soundEffects.playSuccess();
    };

    const handleScan = useCallback(
        async (code: string, format: ScannedFormat) => {
            if (!sessionId) {
                toast.error('Pilih sesi terlebih dahulu.');
                if (soundEnabled) soundEffects.playError();
                setScanStatus('error');
                setTimeout(() => setScanStatus('idle'), 1200);
                return;
            }
            // Kamera sedang diarahkan ke wajah, bukan kartu.
            if (isTakingPhoto) return;
            const res = await send(api.attendance.scan.$post({ json: { sessionId, code, format } }));
            if (res.success) {
                setLastScan(res.scan);
                setHasCamera(Boolean(scannerRef.current?.querySelector('video')?.videoWidth));
                if (soundEnabled) soundEffects.playSuccess();
                setScanStatus('success');
            } else {
                // Jangan sampai "Bukan orangnya" membatalkan anggota sebelumnya.
                setLastScan(null);
                toast.error(res.message);
                if (soundEnabled) soundEffects.playError();
                setScanStatus('error');
            }
            setTimeout(() => setScanStatus('idle'), 1200);

            addLog({ ok: res.success, message: res.message, format });
        },
        [sessionId, soundEnabled, isTakingPhoto, setLastScan, addLog]
    );

    async function handleManualCodeSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        const trimmed = manualCode.trim().toUpperCase();
        if (!trimmed) return;
        setIsSubmittingCode(true);
        try {
            await handleScan(trimmed, 'CODE_128');
            setManualCode('');
        } finally {
            setIsSubmittingCode(false);
        }
    }

    if (sessions.length === 0) {
        return (
            <div className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
                Belum ada sesi yang terbuka. Buka sesi pertemuan terlebih dahulu di menu Kelas & Sesi.
            </div>
        );
    }

    return (
        <div className="grid gap-6 lg:grid-cols-2">
            <div className="grid min-w-0 content-start gap-4">
                <div className="flex items-end justify-between gap-2">
                    <div className="grid flex-1 min-w-0 gap-1.5">
                        <Label>Sesi aktif</Label>
                        <Select value={sessionId} onValueChange={(v) => selectSession(v as string | null)} items={sessionItems}>
                            <SelectTrigger className="w-full min-w-0 overflow-hidden">
                                <SelectValue placeholder="Pilih sesi" />
                            </SelectTrigger>
                            <SelectContent>
                                {sessionItems.map((item) => (
                                    <SelectItem key={item.value} value={item.value}>
                                        {item.label}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                    <Button
                        type="button"
                        variant={soundEnabled ? 'outline' : 'ghost'}
                        size="icon"
                        onClick={handleToggleSound}
                        title={soundEnabled ? 'Suara Aktif (Klik untuk Mute)' : 'Suara Hening (Klik untuk Unmute)'}
                        className="size-9 shrink-0"
                    >
                        {soundEnabled ? (
                            <Volume2 className="size-4 text-primary" />
                        ) : (
                            <VolumeX className="size-4 text-muted-foreground" />
                        )}
                        <span className="sr-only">Toggle Audio</span>
                    </Button>
                </div>

                <div ref={scannerRef}>
                    <CodeScanner onScan={handleScan} scanStatus={scanStatus} />
                </div>

                {lastScan && (
                    <ScanResultCard
                        key={lastScan.attendanceId}
                        scan={lastScan}
                        getVideo={() => scannerRef.current?.querySelector('video') ?? null}
                        hasCamera={hasCamera}
                        isTakingPhoto={isTakingPhoto}
                        onTakingPhotoChange={setIsTakingPhoto}
                        onPhotoSaved={(photoVersion) => setLastScan({ ...lastScan, photoVersion })}
                        onCancelled={(message) => {
                            setLastScan(null);
                            addLog({ ok: false, message });
                        }}
                    />
                )}

                <form
                    onSubmit={handleManualCodeSubmit}
                    className="grid gap-2 rounded-xl border border-border bg-card p-4"
                >
                    <Label htmlFor="usb-barcode-input">Input Cepat Kode Anggota / USB Scanner</Label>
                    <div className="flex gap-2">
                        <Input
                            id="usb-barcode-input"
                            name="manualBarcode"
                            value={manualCode}
                            onChange={(e) => setManualCode(e.target.value.toUpperCase())}
                            placeholder="Contoh: ISC2601001"
                            className="font-mono uppercase"
                        />
                        <Button type="submit" size="lg" disabled={isSubmittingCode || !manualCode.trim()}>
                            {isSubmittingCode ? 'Mencatat...' : 'Catat Hadir'}
                        </Button>
                    </div>
                </form>
            </div>

            <Card className="min-w-0 self-start">
                <CardHeader className="border-b border-border/70 pb-3">
                    <CardTitle className="text-sm">Hasil Scan Terakhir</CardTitle>
                </CardHeader>
                <CardContent className="pt-4">
                    {log.length === 0 ? (
                        <p className="text-sm text-muted-foreground">
                            Arahkan QR Code atau Barcode Code 128 ke kamera, atau pindai dengan USB Scanner.
                        </p>
                    ) : (
                        <ul className="grid gap-2">
                            {log.map((entry) => (
                                <li
                                    key={entry.key}
                                    className="flex items-center justify-between gap-2 rounded-lg border border-border/70 bg-muted/20 px-3 py-2 text-sm"
                                >
                                    <span className={entry.ok ? 'font-medium text-foreground' : 'text-destructive'}>
                                        {entry.message}
                                    </span>
                                    {entry.format && (
                                        <Badge variant="outline" className="font-mono">
                                            {entry.format === 'QR_CODE' ? 'QR' : 'Code 128'}
                                        </Badge>
                                    )}
                                </li>
                            ))}
                        </ul>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
