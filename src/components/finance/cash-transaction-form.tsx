'use client';

import { useActionState, useState } from 'react';
import { toast } from 'sonner';
import { api, useMutate } from '@/lib/api-client';
import { CASH_CATEGORIES, type CashTransactionFormValues } from '@/lib/validation/finance.schema';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export type MemberOption = {
    id: string;
    fullName: string;
    barcodeId: string;
    divisionName: string | null;
};

const TYPE_ITEMS = [
    { value: 'IN', label: 'Kas Masuk (Iuran / Pemasukan)' },
    { value: 'OUT', label: 'Kas Keluar (Pengeluaran)' },
] as const;

export function CashTransactionForm({ members }: { members: MemberOption[] }) {
    const mutate = useMutate();
    const [txType, setTxType] = useState<'IN' | 'OUT'>('IN');
    const [category, setCategory] = useState<string>(CASH_CATEGORIES.IN[0]);
    const [memberId, setMemberId] = useState<string>('');
    const [, formAction, isPending] = useActionState(async (_previous: unknown, formData: FormData) => {
        const result = await mutate(
            api.finance.transactions.$post({ json: Object.fromEntries(formData) as unknown as CashTransactionFormValues })
        );
        if (result.success) {
            toast.success(result.message);
        } else {
            toast.error(result.message);
        }
    }, undefined);

    const categoryItems = CASH_CATEGORIES[txType].map((c) => ({ value: c, label: c }));
    const memberItems = [
        { value: '', label: 'Tanpa anggota spesifik (Umum)' },
        ...members.map((m) => ({
            value: m.id,
            label: `${m.fullName} (${m.barcodeId})${m.divisionName ? ` · ${m.divisionName}` : ''}`,
        })),
    ];

    function handleTypeChange(nextType: 'IN' | 'OUT') {
        setTxType(nextType);
        setCategory(CASH_CATEGORIES[nextType][0]);
        if (nextType === 'OUT') {
            setMemberId('');
        }
    }

    return (
        <Card className="max-w-xl">
            <CardHeader>
                <CardTitle>Input Transaksi Kas</CardTitle>
                <CardDescription>
                    Setiap transaksi dicatat secara atomik beserta kalkulasi saldo berjalan.
                </CardDescription>
            </CardHeader>
            <CardContent>
                <form action={formAction} className="grid gap-4">
                    <input type="hidden" name="type" value={txType} />
                    <input type="hidden" name="category" value={category} />
                    <input type="hidden" name="memberId" value={txType === 'IN' ? memberId : ''} />

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div className="grid gap-1.5">
                            <Label>Jenis Transaksi</Label>
                            <Select
                                value={txType}
                                onValueChange={(v) => handleTypeChange((v as 'IN' | 'OUT') ?? 'IN')}
                                items={TYPE_ITEMS}
                            >
                                <SelectTrigger className="w-full">
                                    <SelectValue placeholder="Pilih jenis" />
                                </SelectTrigger>
                                <SelectContent>
                                    {TYPE_ITEMS.map((item) => (
                                        <SelectItem key={item.value} value={item.value}>
                                            {item.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="grid gap-1.5">
                            <Label>Kategori</Label>
                            <Select
                                value={category}
                                onValueChange={(v) => setCategory((v as string) ?? CASH_CATEGORIES[txType][0])}
                                items={categoryItems}
                            >
                                <SelectTrigger className="w-full">
                                    <SelectValue placeholder="Pilih kategori" />
                                </SelectTrigger>
                                <SelectContent>
                                    {categoryItems.map((item) => (
                                        <SelectItem key={item.value} value={item.value}>
                                            {item.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    </div>

                    {txType === 'IN' && (
                        <div className="grid gap-1.5">
                            <Label>Anggota Pembayar Iuran (Opsional)</Label>
                            <Select
                                value={memberId}
                                onValueChange={(v) => setMemberId((v as string) ?? '')}
                                items={memberItems}
                            >
                                <SelectTrigger className="w-full">
                                    <SelectValue placeholder="Pilih anggota" />
                                </SelectTrigger>
                                <SelectContent>
                                    {memberItems.map((item) => (
                                        <SelectItem key={item.value} value={item.value}>
                                            {item.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    )}

                    <div className="grid gap-1.5">
                        <Label htmlFor="cash-amount">Nominal (Rp, Bilangan Bulat)</Label>
                        <Input
                            id="cash-amount"
                            name="amount"
                            type="number"
                            min={1}
                            step={1}
                            required
                            placeholder="10000"
                        />
                    </div>

                    <div className="grid gap-1.5">
                        <Label htmlFor="cash-description">Keterangan</Label>
                        <Input
                            id="cash-description"
                            name="description"
                            required
                            minLength={3}
                            placeholder={
                                txType === 'IN'
                                    ? 'Iuran kas bulan November'
                                    : 'Pembelian spidol & konsumsi pertemuan'
                            }
                        />
                    </div>

                    <Button type="submit" disabled={isPending}>
                        {isPending ? 'Menyimpan...' : 'Simpan Transaksi Kas'}
                    </Button>
                </form>
            </CardContent>
        </Card>
    );
}
