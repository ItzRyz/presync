'use client';

import { useRef, useState } from 'react';
import { Camera } from 'lucide-react';
import { toast } from 'sonner';
import { api, useMutate } from '@/lib/api-client';
import { toPhotoFile } from '@/lib/photo';
import { Button } from '@/components/ui/button';

/** Memilih foto dari perangkat. Di HP, pilihannya termasuk kamera. */
export function PhotoUploadButton({
    userId,
    label,
    onUploaded,
}: {
    userId: string;
    label: string;
    onUploaded?: (photoVersion: number) => void;
}) {
    const mutate = useMutate();
    const inputRef = useRef<HTMLInputElement>(null);
    const [isPending, setIsPending] = useState(false);

    async function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
        const source = e.target.files?.[0];
        e.target.value = '';
        if (!source) return;
        setIsPending(true);
        try {
            const file = await toPhotoFile(source);
            const res = await mutate(
                api.members[':id'].photo.$put({ param: { id: userId }, form: { file } })
            );
            if (res.success) {
                toast.success(res.message);
                if ('photoVersion' in res && res.photoVersion) onUploaded?.(res.photoVersion);
            } else {
                toast.error(res.message);
            }
        } catch {
            toast.error('Foto tidak bisa dibaca. Coba file JPG atau PNG.');
        } finally {
            setIsPending(false);
        }
    }

    return (
        <>
            <input ref={inputRef} type="file" accept="image/*" hidden onChange={handleChange} />
            <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isPending}
                onClick={() => inputRef.current?.click()}
            >
                <Camera className="size-3.5" aria-hidden="true" />
                {isPending ? 'Menyimpan...' : label}
            </Button>
        </>
    );
}
