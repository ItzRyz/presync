'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Volume2, VolumeX } from 'lucide-react';
import { toast } from 'sonner';
import { isClassMember, isLate, type ClassScope } from '@/lib/attendance';
import { syncScans } from '@/lib/scan-sync';
import { BARCODE_ID_PATTERN } from '@/lib/validation/attendance.schema';
import { CodeScanner, type ScannedFormat } from '@/components/attendance/code-scanner';
import { useRoster } from '@/components/attendance/use-roster';
import { ScanResultCard } from '@/components/attendance/scan-result-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { soundEffects } from '@/lib/sound';
import { useScanStore } from '@/stores/scan-store';

export type OpenSessionOption = {
    id: string;
    label: string;
    sessionDate: string;
    startTime: string;
    class: ClassScope;
    recordedUserIds: string[];
};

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
        accepted,
        queue,
        soundEnabled,
        selectSession,
        setLastScan,
        addLog,
        addScan,
        toggleSound,
    } = useScanStore();
    // Sesi yang dipilih sebelumnya bisa saja sudah ditutup.
    const session = sessions.find((s) => s.id === selectedId) ?? sessions[0];
    const sessionId = session?.id ?? null;
    const { roster, clockOffset } = useRoster();
    const router = useRouter();
    const recorded = new Set([
        ...(session?.recordedUserIds ?? []),
        ...Object.values(accepted)
            .filter((key) => key.startsWith(`${sessionId}:`))
            .map((key) => key.split(':')[1]),
    ]);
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

    function signal(ok: boolean) {
        if (soundEnabled) {
            if (ok) soundEffects.playSuccess();
            else soundEffects.playError();
        }
        setScanStatus(ok ? 'success' : 'error');
        setTimeout(() => setScanStatus('idle'), 1200);
    }

    function reject(message: string, format: ScannedFormat) {
        // Jangan sampai "Bukan orangnya" membatalkan anggota sebelumnya.
        setLastScan(null);
        toast.error(message);
        addLog({ ok: false, message, format });
        signal(false);
    }

    async function handleScan(rawCode: string, format: ScannedFormat) {
        // Kamera sedang diarahkan ke wajah, bukan kartu.
        if (isTakingPhoto) return;
        if (!session) return reject('Pilih sesi terlebih dahulu.', format);

        const code = rawCode.trim().toUpperCase();
        if (!BARCODE_ID_PATTERN.test(code)) return reject('Kode kartu tidak dikenali.', format);

        const scannedAt = new Date(Date.now() + clockOffset.current);
        const scan = {
            id: crypto.randomUUID(),
            sessionId: session.id,
            code,
            format,
            scannedAt: scannedAt.toISOString(),
        };
        setHasCamera(Boolean(scannerRef.current?.querySelector('video')?.videoWidth));

        const member = roster.current.get(code);
        if (member) {
            if (recorded.has(member.id)) {
                return reject(`${member.fullName} sudah tercatat di sesi ini.`, format);
            }
            const late = isLate(scannedAt, session.sessionDate, session.startTime);
            const isGuest = !isClassMember(member, session.class);
            addScan(scan, {
                result: {
                    attendanceId: scan.id,
                    memberId: member.id,
                    fullName: member.fullName,
                    barcodeId: member.barcodeId,
                    isLate: late,
                    isGuest,
                    photoVersion: member.photoVersion,
                },
                message: `${member.fullName} tercatat ${late ? 'terlambat' : 'hadir'}${isGuest ? ' (tamu, di luar kelas ini)' : ''}.`,
            });
            signal(true);
            void syncScans();
            return;
        }

        // Anggota baru atau data perangkat belum termuat: tunggu jawaban server.
        addScan(scan, null);
        await syncScans();
        const { queue: remaining, accepted: known } = useScanStore.getState();
        if (remaining.some(({ id }) => id === scan.id)) {
            addLog({ ok: true, message: `${code} disimpan. Namanya muncul setelah online.`, format });
            signal(true);
        } else {
            signal(Boolean(known[scan.id]));
        }
    }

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

                <div className="flex flex-wrap items-center justify-between gap-2 text-sm" role="status">
                    <span className="font-medium">{recorded.size} tercatat</span>
                    {queue.length > 0 && (
                        <span className="text-muted-foreground">
                            {queue.length} scan menunggu dikirim. Jangan hapus data browser ini.
                        </span>
                    )}
                </div>

                {lastScan && (
                    <ScanResultCard
                        key={lastScan.attendanceId}
                        scan={lastScan}
                        getVideo={() => scannerRef.current?.querySelector('video') ?? null}
                        hasCamera={hasCamera}
                        isTakingPhoto={isTakingPhoto}
                        onTakingPhotoChange={setIsTakingPhoto}
                        onPhotoSaved={(photoVersion) => {
                            setLastScan({ ...lastScan, photoVersion });
                            const member = roster.current.get(lastScan.barcodeId);
                            if (member) roster.current.set(member.barcodeId, { ...member, photoVersion });
                        }}
                        onCancelled={(message) => {
                            setLastScan(null);
                            addLog({ ok: false, message });
                            router.refresh();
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
