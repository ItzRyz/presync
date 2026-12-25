'use client';

import { useState, useTransition } from 'react';
import { Archive, ArchiveRestore, Pencil } from 'lucide-react';
import { toast } from 'sonner';
import { api, useMutate } from '@/lib/api-client';
import { DAY_LABELS, DAYS_OF_WEEK } from '@/lib/validation/class.schema';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

type DivisionOption = { id: string; name: string };

type ClassItem = {
    id: string;
    name: string;
    description: string | null;
    divisionId: string;
    dayOfWeek: (typeof DAYS_OF_WEEK)[number];
    startTime: string;
    endTime: string;
    isActive: boolean;
};

const dayItems = DAYS_OF_WEEK.map((day) => ({ value: day, label: DAY_LABELS[day] }));

export function EditClassDialog({
    classItem,
    divisions,
}: {
    classItem: ClassItem;
    divisions: DivisionOption[];
}) {
    const mutate = useMutate();
    const [open, setOpen] = useState(false);
    const [isPending, startTransition] = useTransition();

    const [name, setName] = useState(classItem.name);
    const [description, setDescription] = useState(classItem.description ?? '');
    const [divisionId, setDivisionId] = useState(classItem.divisionId);
    const [dayOfWeek, setDayOfWeek] = useState<(typeof DAYS_OF_WEEK)[number]>(classItem.dayOfWeek);
    const [startTime, setStartTime] = useState(classItem.startTime.slice(0, 5));
    const [endTime, setEndTime] = useState(classItem.endTime.slice(0, 5));

    const divisionItems = divisions.map((d) => ({ value: d.id, label: d.name }));

    function handleSave(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        const payload = {
            name,
            description: description.trim() !== '' ? description.trim() : undefined,
            divisionId,
            dayOfWeek,
            startTime,
            endTime,
        };

        startTransition(async () => {
            const res = await mutate(api.classes[':id'].$patch({ param: { id: classItem.id }, json: payload }));
            if (res.success) {
                toast.success(res.message);
                setOpen(false);
            } else {
                toast.error(res.message);
            }
        });
    }

    function handleToggleActive() {
        startTransition(async () => {
            const res = await mutate(api.classes[':id'].active.$patch({ param: { id: classItem.id }, json: { isActive: !classItem.isActive } }));
            if (res.success) {
                toast.success(res.message);
            } else {
                toast.error(res.message);
            }
        });
    }

    return (
        <div className="inline-flex items-center gap-1.5">
            <Dialog open={open} onOpenChange={setOpen}>
                <DialogTrigger render={<Button variant="outline" size="sm" />}>
                    <Pencil className="size-3.5" />
                    Edit
                </DialogTrigger>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Edit Jadwal Kelas</DialogTitle>
                        <DialogDescription>Perbarui informasi jadwal rutin kelas.</DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleSave} className="grid gap-3">
                        <div className="grid gap-1.5">
                            <Label htmlFor={`edit-name-${classItem.id}`}>Nama kelas</Label>
                            <Input
                                id={`edit-name-${classItem.id}`}
                                required
                                minLength={3}
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                            />
                        </div>
                        <div className="grid gap-1.5">
                            <Label htmlFor={`edit-desc-${classItem.id}`}>Deskripsi (opsional)</Label>
                            <Input
                                id={`edit-desc-${classItem.id}`}
                                value={description}
                                onChange={(e) => setDescription(e.target.value)}
                            />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <div className="grid gap-1.5">
                                <Label>Divisi</Label>
                                <Select
                                    items={divisionItems}
                                    value={divisionId}
                                    onValueChange={(val) => {
                                        if (val) setDivisionId(val);
                                    }}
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
                                    items={dayItems}
                                    value={dayOfWeek}
                                    onValueChange={(val) => {
                                        if (val) setDayOfWeek(val as (typeof DAYS_OF_WEEK)[number]);
                                    }}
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
                                <Label htmlFor={`edit-start-${classItem.id}`}>Jam mulai</Label>
                                <Input
                                    id={`edit-start-${classItem.id}`}
                                    type="time"
                                    required
                                    value={startTime}
                                    onChange={(e) => setStartTime(e.target.value)}
                                />
                            </div>
                            <div className="grid gap-1.5">
                                <Label htmlFor={`edit-end-${classItem.id}`}>Jam selesai</Label>
                                <Input
                                    id={`edit-end-${classItem.id}`}
                                    type="time"
                                    required
                                    value={endTime}
                                    onChange={(e) => setEndTime(e.target.value)}
                                />
                            </div>
                        </div>
                        <DialogFooter>
                            <Button type="submit" disabled={isPending}>
                                {isPending ? 'Menyimpan...' : 'Simpan Perubahan'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <Button
                variant={classItem.isActive ? 'outline' : 'secondary'}
                size="sm"
                onClick={handleToggleActive}
                disabled={isPending}
            >
                {classItem.isActive ? (
                    <>
                        <Archive className="size-3.5" />
                        Arsipkan
                    </>
                ) : (
                    <>
                        <ArchiveRestore className="size-3.5" />
                        Aktifkan
                    </>
                )}
            </Button>
        </div>
    );
}
