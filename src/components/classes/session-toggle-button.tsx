'use client';

import { useTransition } from 'react';
import { Lock, LockOpen } from 'lucide-react';
import { toast } from 'sonner';
import { api, useMutate } from '@/lib/api-client';
import { Button } from '@/components/ui/button';

export function SessionToggleButton({ sessionId, isOpen }: { sessionId: string; isOpen: boolean }) {
    const mutate = useMutate();
    const [isPending, startTransition] = useTransition();

    function toggle() {
        startTransition(async () => {
            const res = await mutate(api.sessions[':id'].$patch({ param: { id: sessionId }, json: { isOpen: !isOpen } }));
            if (res.success) toast.success(res.message);
            else toast.error(res.message);
        });
    }

    return (
        <Button size="sm" variant="outline" onClick={toggle} disabled={isPending} className="gap-1.5">
            {isOpen ? (
                <Lock className="size-3.5" aria-hidden="true" />
            ) : (
                <LockOpen className="size-3.5" aria-hidden="true" />
            )}
            {isPending ? 'Memproses...' : isOpen ? 'Tutup Sesi' : 'Buka Sesi'}
        </Button>
    );
}
