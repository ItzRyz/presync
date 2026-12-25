'use client';

import { useActionState, useState } from 'react';
import { Plus } from 'lucide-react';
import { toast } from 'sonner';
import { api, useMutate } from '@/lib/api-client';
import { DAY_LABELS, DAYS_OF_WEEK, type CreateClassFormValues } from '@/lib/validation/class.schema';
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

type DivisionOption = { id: string; name: string };
type BatchOption = { id: string; code: string; name: string };

const dayItems = DAYS_OF_WEEK.map((day) => ({ value: day, label: DAY_LABELS[day] }));

export function CreateClassDialog({
    divisions,
    batches = [],
    triggerLabel = 'Buat Kelas',
    variant = 'default',
    size = 'default',
}: {
    divisions: DivisionOption[];
    batches?: BatchOption[];
    triggerLabel?: string;
    variant?: 'default' | 'outline' | 'secondary';
    size?: 'default' | 'sm' | 'lg';
}) {
    const mutate = useMutate();
    const [open, setOpen] = useState(false);
    const [, formAction, isPending] = useActionState(async (_previous: unknown, formData: FormData) => {
        const result = await mutate(
            api.classes.$post({ json: Object.fromEntries(formData) as unknown as CreateClassFormValues })
        );
        if (result.success) {
            toast.success(result.message);
            setOpen(false);
        } else {
            toast.error(result.message);
        }
    }, undefined);
    const divisionItems = divisions.map((d) => ({ value: d.id, label: d.name }));
    const batchItems = [
        { value: '', label: 'Semua / Lintas Batch' },
        ...batches.map((b) => ({ value: b.id, label: `${b.code} — ${b.name}` })),
    ];

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger render={<Button variant={variant} size={size} className="gap-1.5" />}>
                <Plus className="size-3.5" aria-hidden="true" />
                <span>{triggerLabel}</span>
            </DialogTrigger>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Jadwal Kelas Rutin</DialogTitle>
                    <DialogDescription>Kelas mingguan untuk satu divisi.</DialogDescription>
                </DialogHeader>
                <form action={formAction} className="grid gap-3">
                    <div className="grid gap-1.5">
                        <Label htmlFor="class-name">Nama kelas</Label>
                        <Input id="class-name" name="name" required minLength={3} placeholder="Fundamental React" />
                    </div>
                    <div className="grid gap-1.5">
                        <Label htmlFor="class-description">Deskripsi (opsional)</Label>
                        <Input id="class-description" name="description" />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        <div className="grid gap-1.5">
                            <Label>Divisi</Label>
                            <Select
                                name="divisionId"
                                items={divisionItems}
                                defaultValue={divisionItems[0]?.value}
                                required
                            >
                                <SelectTrigger className="w-full">
                                    <SelectValue placeholder="Pilih divisi" />
                                </SelectTrigger>
                                <SelectContent>
                                    {divisionItems.map((item) => (
                                        <SelectItem key={item.value} value={item.value}>
                                            {item.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="grid gap-1.5">
                            <Label>Hari</Label>
                            <Select
                                name="dayOfWeek"
                                items={dayItems}
                                defaultValue="MONDAY"
                                required
                            >
                                <SelectTrigger className="w-full">
                                    <SelectValue placeholder="Pilih hari" />
                                </SelectTrigger>
                                <SelectContent>
                                    {dayItems.map((item) => (
                                        <SelectItem key={item.value} value={item.value}>
                                            {item.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        <div className="grid gap-1.5">
                            <Label htmlFor="class-start">Jam mulai</Label>
                            <Input id="class-start" name="startTime" type="time" required />
                        </div>
                        <div className="grid gap-1.5">
                            <Label htmlFor="class-end">Jam selesai</Label>
                            <Input id="class-end" name="endTime" type="time" required />
                        </div>
                    </div>
                    {batches.length > 0 && (
                        <div className="grid gap-1.5">
                            <Label>Batch (Opsional)</Label>
                            <Select name="batchId" items={batchItems} defaultValue="">
                                <SelectTrigger className="w-full">
                                    <SelectValue placeholder="Pilih batch (opsional)" />
                                </SelectTrigger>
                                <SelectContent>
                                    {batchItems.map((item) => (
                                        <SelectItem key={item.value || 'none'} value={item.value}>
                                            {item.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    )}
                    <DialogFooter>
                        <Button type="submit" disabled={isPending}>
                            {isPending ? 'Menyimpan...' : 'Simpan'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
