'use client';

import { useTransition } from 'react';
import { CopyPlus } from 'lucide-react';
import { toast } from 'sonner';
import { api, useMutate } from '@/lib/api-client';
import { Button } from '@/components/ui/button';

export function CloneClassButton({ classId }: { classId: string }) {
    const mutate = useMutate();
    const [isPending, startTransition] = useTransition();

    return (
        <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isPending}
            onClick={() => {
                startTransition(async () => {
                    const res = await mutate(api.classes[':id'].clone.$post({ param: { id: classId } }));
                    if (res.success) {
                        toast.success(res.message);
                    } else {
                        toast.error(res.message);
                    }
                });
            }}
        >
            <CopyPlus className="mr-1 h-3.5 w-3.5" />
            {isPending ? 'Menyalin...' : 'Salin ke Semester Aktif'}
        </Button>
    );
}

