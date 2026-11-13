'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { CopyPlus } from 'lucide-react';
import { toast } from 'sonner';
import { cloneClassToActiveSemesterAction } from '@/lib/actions/semester.actions';
import { Button } from '@/components/ui/button';

export function CloneClassButton({ classId }: { classId: string }) {
    const router = useRouter();
    const [isPending, startTransition] = useTransition();

    return (
        <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isPending}
            onClick={() => {
                startTransition(async () => {
                    const res = await cloneClassToActiveSemesterAction(classId);
                    if (res.success) {
                        toast.success(res.message);
                        router.refresh();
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

