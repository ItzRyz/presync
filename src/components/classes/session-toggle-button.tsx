'use client';

import { useTransition } from 'react';
import { toast } from 'sonner';
import { setSessionOpenAction } from '@/lib/actions/class.actions';
import { Button } from '@/components/ui/button';

export function SessionToggleButton({ sessionId, isOpen }: { sessionId: string; isOpen: boolean }) {
    const [isPending, startTransition] = useTransition();

    function toggle() {
        startTransition(async () => {
            const res = await setSessionOpenAction({ sessionId, isOpen: !isOpen });
            if (res.success) toast.success(res.message);
            else toast.error(res.message);
        });
    }

    return (
        <Button size="sm" variant={isOpen ? 'destructive' : 'outline'} onClick={toggle} disabled={isPending}>
            {isPending ? 'Memproses...' : isOpen ? 'Tutup Sesi' : 'Buka Sesi'}
        </Button>
    );
}
