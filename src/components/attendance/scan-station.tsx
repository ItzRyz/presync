'use client';

import { useCallback, useState } from 'react';
import { toast } from 'sonner';
import { scanAttendanceAction } from '@/lib/actions/attendance.actions';
import { CodeScanner, type ScannedFormat } from '@/components/attendance/code-scanner';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export type OpenSessionOption = { id: string; label: string };

type ScanLogEntry = { key: number; ok: boolean; message: string; format: ScannedFormat };

const MAX_LOG_ENTRIES = 10;

export function ScanStation({ sessions }: { sessions: OpenSessionOption[] }) {
    const [sessionId, setSessionId] = useState<string | null>(sessions[0]?.id ?? null);
    const [log, setLog] = useState<ScanLogEntry[]>([]);
    const sessionItems = sessions.map((s) => ({ value: s.id, label: s.label }));

    const handleScan = useCallback(
        async (code: string, format: ScannedFormat) => {
            if (!sessionId) {
                toast.error('Pilih sesi terlebih dahulu.');
                return;
            }
            const res = await scanAttendanceAction({ sessionId, code, format });
            if (res.success) toast.success(res.message);
            else toast.error(res.message);

            setLog((prev) =>
                [{ key: Date.now(), ok: res.success, message: res.message, format }, ...prev].slice(0, MAX_LOG_ENTRIES)
            );
        },
        [sessionId]
    );

    if (sessions.length === 0) {
        return (
            <p className="text-sm text-muted-foreground">
                Belum ada sesi yang terbuka. Buka sesi pertemuan di halaman Kelas.
            </p>
        );
    }

    return (
        <div className="grid gap-4 lg:grid-cols-2">
            <div className="grid content-start gap-3">
                <div className="grid gap-1.5">
                    <Label>Sesi aktif</Label>
                    <Select value={sessionId} onValueChange={(v) => setSessionId(v as string | null)} items={sessionItems}>
                        <SelectTrigger className="w-full">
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
                <CodeScanner onScan={handleScan} />
            </div>

            <Card>
                <CardHeader>
                    <CardTitle className="text-sm">Hasil scan terakhir</CardTitle>
                </CardHeader>
                <CardContent>
                    {log.length === 0 ? (
                        <p className="text-sm text-muted-foreground">Arahkan kartu anggota ke kamera.</p>
                    ) : (
                        <ul className="grid gap-2">
                            {log.map((entry) => (
                                <li key={entry.key} className="flex items-center justify-between gap-2 text-sm">
                                    <span className={entry.ok ? '' : 'text-destructive'}>{entry.message}</span>
                                    <Badge variant="outline">{entry.format === 'QR_CODE' ? 'QR' : 'Code 128'}</Badge>
                                </li>
                            ))}
                        </ul>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
