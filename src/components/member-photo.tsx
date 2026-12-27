'use client';

import { useState } from 'react';
import { cn } from '@/lib/utils';

export function MemberPhoto({
    userId,
    fullName,
    version,
    className,
}: {
    userId: string;
    fullName: string;
    version: number | null;
    className?: string;
}) {
    const src = `/api/members/${userId}/photo?v=${version}`;
    const [failedSrc, setFailedSrc] = useState('');

    if (version === null || failedSrc === src) {
        return (
            <div
                aria-hidden="true"
                className={cn(
                    'flex shrink-0 items-center justify-center rounded-xl bg-muted font-semibold text-muted-foreground',
                    className
                )}
            >
                {fullName.slice(0, 2).toUpperCase()}
            </div>
        );
    }
    return (
        // Foto butuh cookie login, jadi tidak bisa lewat pengoptimal gambar Next.js.
        // eslint-disable-next-line @next/next/no-img-element
        <img
            src={src}
            alt={`Foto ${fullName}`}
            loading="lazy"
            onError={() => setFailedSrc(src)}
            className={cn('shrink-0 rounded-xl bg-muted object-cover', className)}
        />
    );
}
