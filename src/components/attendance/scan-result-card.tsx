'use client';

import { useState } from 'react';
import { Camera, UserX } from 'lucide-react';
import { toast } from 'sonner';
import { api, send } from '@/lib/api-client';
import { toPhotoFile } from '@/lib/photo';
import type { ScanResult } from '@/server/services/attendance';
import { MemberPhoto } from '@/components/member-photo';
import { PhotoUploadButton } from '@/components/photo-upload-button';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

export function ScanResultCard({
    scan,
    getVideo,
    hasCamera,
    isTakingPhoto,
    onTakingPhotoChange,
    onPhotoSaved,
    onCancelled,
}: {
    scan: ScanResult;
    /** Video kamera scanner yang sedang berjalan. */
    getVideo: () => HTMLVideoElement | null;
    hasCamera: boolean;
    isTakingPhoto: boolean;
    onTakingPhotoChange: (value: boolean) => void;
    onPhotoSaved: (photoVersion: number) => void;
    onCancelled: (message: string) => void;
}) {
    const [isPending, setIsPending] = useState(false);

    async function handleCancel() {
        setIsPending(true);
        const res = await send(
            api.attendance[':id'].cancel.$post({ param: { id: scan.attendanceId } })
        );
        setIsPending(false);
        if (res.success) onCancelled(res.message);
        else toast.error(res.message);
    }

    async function handleCapture() {
        const video = getVideo();
        if (!video) return;
        setIsPending(true);
        try {
            const file = await toPhotoFile(video);
            const res = await send(
                api.members[':id'].photo.$put({ param: { id: scan.memberId }, form: { file } })
            );
            if (res.success && 'photoVersion' in res && res.photoVersion) {
                onPhotoSaved(res.photoVersion);
                onTakingPhotoChange(false);
            } else {
                toast.error(res.message);
            }
        } catch {
            toast.error('Kamera belum siap. Coba lagi.');
        } finally {
            setIsPending(false);
        }
    }

    return (
        <section aria-live="polite" className="grid gap-3 rounded-xl border border-border bg-card p-4">
            <div className="flex items-center gap-4">
                <MemberPhoto
                    userId={scan.memberId}
                    fullName={scan.fullName}
                    version={scan.photoVersion}
                    className="size-28 text-2xl"
                />
                <div className="grid min-w-0 gap-1.5">
                    <p className="text-lg leading-tight font-semibold break-words">{scan.fullName}</p>
                    <p className="font-mono text-xs text-muted-foreground">{scan.barcodeId}</p>
                    <div className="flex flex-wrap gap-1.5">
                        <Badge variant={scan.isLate ? 'secondary' : 'default'}>
                            {scan.isLate ? 'Terlambat' : 'Hadir'}
                        </Badge>
                        {scan.isGuest && <Badge variant="outline">Tamu</Badge>}
                        {scan.photoVersion === null && <Badge variant="outline">Belum ada foto</Badge>}
                    </div>
                </div>
            </div>

            {isTakingPhoto ? (
                <div className="grid gap-2">
                    <p className="text-sm">Pastikan orangnya pemilik kartu, lalu arahkan kamera ke wajahnya.</p>
                    <div className="flex gap-2">
                        <Button type="button" size="lg" onClick={handleCapture} disabled={isPending}>
                            <Camera className="size-4" aria-hidden="true" />
                            {isPending ? 'Menyimpan...' : 'Potret'}
                        </Button>
                        <Button
                            type="button"
                            size="lg"
                            variant="ghost"
                            onClick={() => onTakingPhotoChange(false)}
                            disabled={isPending}
                        >
                            Batal
                        </Button>
                    </div>
                </div>
            ) : (
                <div className="flex flex-wrap gap-2">
                    <Button type="button" variant="destructive" size="lg" onClick={handleCancel} disabled={isPending}>
                        <UserX className="size-3.5" aria-hidden="true" />
                        Bukan orangnya
                    </Button>
                    {hasCamera ? (
                        <Button type="button" variant="outline" size="lg" onClick={() => onTakingPhotoChange(true)}>
                            <Camera className="size-3.5" aria-hidden="true" />
                            {scan.photoVersion === null ? 'Ambil Foto' : 'Ganti Foto'}
                        </Button>
                    ) : (
                        <PhotoUploadButton
                            userId={scan.memberId}
                            label={scan.photoVersion === null ? 'Ambil Foto' : 'Ganti Foto'}
                            onUploaded={onPhotoSaved}
                        />
                    )}
                </div>
            )}
        </section>
    );
}
