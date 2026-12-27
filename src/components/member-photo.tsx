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
    if (version === null) {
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
            src={`/api/members/${userId}/photo?v=${version}`}
            alt={`Foto ${fullName}`}
            loading="lazy"
            className={cn('shrink-0 rounded-xl bg-muted object-cover', className)}
        />
    );
}
