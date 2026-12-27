'use client';

import { useState, useTransition } from 'react';
import { CalendarCog } from 'lucide-react';
import { toast } from 'sonner';
import { api, useMutate } from '@/lib/api-client';
import { monthName, monthsBetween, type DuesCharge } from '@/lib/dues';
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

export type DuesSemester = { id: string; name: string; startDate: string; endDate: string; isActive: boolean };

export function DuesChargesDialog({ semesters, charges }: { semesters: DuesSemester[]; charges: DuesCharge[] }) {
    const [open, setOpen] = useState(false);
    const [semesterId, setSemesterId] = useState((semesters.find((s) => s.isActive) ?? semesters[0])?.id ?? '');
    const semester = semesters.find((s) => s.id === semesterId);
    if (!semester) return null;

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger render={<Button variant="outline" size="sm" className="gap-1.5 rounded-full" />}>
                <CalendarCog className="size-3.5" />
                Atur Tarif Iuran
            </DialogTrigger>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Tarif Iuran Bulanan</DialogTitle>
                    <DialogDescription>
                        Centang bulan yang ditagih. Bulan libur dibiarkan kosong. Status semua anggota dihitung ulang setelah disimpan.
                    </DialogDescription>
                </DialogHeader>
                {semesters.length > 1 && (
                    <Select
                        items={semesters.map((s) => ({ value: s.id, label: s.name }))}
                        value={semesterId}
                        onValueChange={(v) => v && setSemesterId(v)}
                    >
                        <SelectTrigger className="w-full" aria-label="Semester">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            {semesters.map((s) => (
                                <SelectItem key={s.id} value={s.id}>
                                    {s.name}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                )}
                <ChargesForm key={semester.id} semester={semester} charges={charges} onSaved={() => setOpen(false)} />
            </DialogContent>
        </Dialog>
    );
}

function ChargesForm({
    semester,
    charges,
    onSaved,
}: {
    semester: DuesSemester;
    charges: DuesCharge[];
    onSaved: () => void;
}) {
    const mutate = useMutate();
    const [isPending, startTransition] = useTransition();
    const [rows, setRows] = useState(() =>
        monthsBetween(semester.startDate, semester.endDate).map((month) => {
            const charge = charges.find((c) => c.month === month);
            return { month, billed: Boolean(charge), amount: charge ? String(charge.amount) : '' };
        })
    );
    const [common, setCommon] = useState('');

    const update = (month: string, change: { billed?: boolean; amount?: string }) =>
        setRows((prev) => prev.map((row) => (row.month === month ? { ...row, ...change } : row)));

    function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        startTransition(async () => {
            const res = await mutate(
                api.finance.dues.charges.$put({
                    json: {
                        semesterId: semester.id,
                        charges: rows
                            .filter((row) => row.billed)
                            .map((row) => ({ month: row.month, amount: Number(row.amount) })),
                    },
                })
            );
            if (res.success) {
                toast.success(res.message);
                onSaved();
            } else {
                toast.error(res.message);
            }
        });
    }

    return (
        <form onSubmit={handleSubmit} className="grid gap-4">
            <div className="grid gap-1.5">
                <Label htmlFor="dues-common">Tarif yang sama untuk semua bulan tercentang (Rp)</Label>
                <div className="flex gap-2">
                    <Input
                        id="dues-common"
                        type="number"
                        min={1}
                        inputMode="numeric"
                        placeholder="Contoh: 10000"
                        value={common}
                        onChange={(e) => setCommon(e.target.value)}
                    />
                    <Button
                        type="button"
                        variant="outline"
                        disabled={!common || !rows.some((row) => row.billed)}
                        onClick={() => setRows((prev) => prev.map((r) => (r.billed ? { ...r, amount: common } : r)))}
                    >
                        Terapkan
                    </Button>
                </div>
            </div>

            <ul className="max-h-72 divide-y divide-border overflow-y-auto rounded-xl border border-border px-3">
                {rows.map((row) => (
                    <li key={row.month} className="flex min-h-12 items-center justify-between gap-3 py-1.5">
                        <label className="flex flex-1 items-center gap-2.5 py-1.5 text-sm">
                            <input
                                type="checkbox"
                                checked={row.billed}
                                onChange={(e) =>
                                    update(row.month, {
                                        billed: e.target.checked,
                                        amount: row.amount || common,
                                    })
                                }
                                className="size-4 accent-primary"
                            />
                            {monthName(row.month)}
                        </label>
                        {row.billed ? (
                            <Input
                                type="number"
                                min={1}
                                step={1}
                                inputMode="numeric"
                                required
                                value={row.amount}
                                onChange={(e) => update(row.month, { amount: e.target.value })}
                                aria-label={`Tarif ${monthName(row.month)}`}
                                className="h-9 w-32 text-right font-mono"
                            />
                        ) : (
                            <span className="text-xs text-muted-foreground">Tidak ditagih</span>
                        )}
                    </li>
                ))}
            </ul>

            <DialogFooter>
                <Button type="submit" disabled={isPending}>
                    {isPending ? 'Menyimpan...' : 'Simpan Tarif'}
                </Button>
            </DialogFooter>
        </form>
    );
}
