'use client';

import { useActionState, useEffect, useState } from 'react';
import { CalendarPlus } from 'lucide-react';
import { toast } from 'sonner';
import { createSessionAction } from '@/lib/actions/class.actions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';

/** Tanggal lokal hari ini dalam format YYYY-MM-DD (bukan UTC). */
function todayLocal(): string {
    const now = new Date();
    const offsetMs = now.getTimezoneOffset() * 60_000;
    return new Date(now.getTime() - offsetMs).toISOString().slice(0, 10);
}

export function CreateSessionDialog({ classId }: { classId: string }) {
    const [open, setOpen] = useState(false);
    const [state, formAction, isPending] = useActionState(createSessionAction, null);

    useEffect(() => {
        if (!state) return;
        if (state.success) {
            toast.success(state.message);
            setOpen(false);
        } else {
            toast.error(state.message);
        }
    }, [state]);

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger render={<Button />}>
                <CalendarPlus />
                Buka Sesi Baru
            </DialogTrigger>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Sesi Pertemuan Baru</DialogTitle>
                    <DialogDescription>Sesi langsung terbuka untuk absensi.</DialogDescription>
                </DialogHeader>
                <form action={formAction} className="grid gap-3">
                    <input type="hidden" name="classId" value={classId} />
                    <div className="grid gap-1.5">
                        <Label htmlFor="session-topic">Topik</Label>
                        <Input id="session-topic" name="topic" required minLength={3} placeholder="State & Props" />
                    </div>
                    <div className="grid gap-1.5">
                        <Label htmlFor="session-date">Tanggal</Label>
                        <Input id="session-date" name="sessionDate" type="date" required defaultValue={todayLocal()} />
                    </div>
                    <DialogFooter>
                        <Button type="submit" disabled={isPending}>
                            {isPending ? 'Menyimpan...' : 'Buka Sesi'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
