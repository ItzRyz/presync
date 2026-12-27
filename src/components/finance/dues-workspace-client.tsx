'use client';

import { useMemo, useState, useTransition } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import {
    ArrowDownRight,
    ArrowUpRight,
    BarChart3,
    BookOpen,
    CheckCircle2,
    Clock,
    ReceiptText,
    RotateCcw,
    Search,
    Sparkles,
    Users,
    Wallet,
    Zap,
} from 'lucide-react';
import { api, useMutate } from '@/lib/api-client';
import type { MemberDuesStatusRow, RecentDuesTransactionRow } from '@/lib/db/queries/finance';
import { DUES_CATEGORY, duesLabel, type DuesCharge } from '@/lib/dues';
import { CASH_CATEGORIES } from '@/lib/validation/finance.schema';
import { DuesChargesDialog, type DuesSemester } from '@/components/finance/dues-charges-dialog';
import { PrintableReceiptDialog } from '@/components/finance/printable-receipt-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';

interface DuesWorkspaceClientProps {
    currentBalance: number;
    thisMonthIn: number;
    thisMonthOut: number;
    thisMonthTxCount: number;
    members: MemberDuesStatusRow[];
    charges: DuesCharge[];
    /** Tarif bulan berjalan, atau null jika tidak ditagih. */
    currentCharge: number | null;
    semesters: DuesSemester[];
    recentTransactions: RecentDuesTransactionRow[];
    currentMonthLabel: string;
    canEmailReceipts: boolean;
}

const PRESET_AMOUNTS = [5000, 10000, 15000, 20000, 50000];

const formatRupiah = (amount: number) =>
    new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        maximumFractionDigits: 0,
    }).format(amount);

const formatDateShort = (iso: string) =>
    new Intl.DateTimeFormat('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'Asia/Jakarta',
    }).format(new Date(iso));

export function DuesWorkspaceClient({
    currentBalance,
    thisMonthIn,
    thisMonthOut,
    thisMonthTxCount,
    members,
    charges,
    currentCharge,
    semesters,
    recentTransactions,
    currentMonthLabel,
    canEmailReceipts,
}: DuesWorkspaceClientProps) {
    const mutate = useMutate();
    const defaultAmount = currentCharge ? String(currentCharge) : '';
    const [isPending, startTransition] = useTransition();
    const [sendReceipt, setSendReceipt] = useState(false);
    const [sendBatchReceipts, setSendBatchReceipts] = useState(false);

    // Left Form State
    const [txType, setTxType] = useState<'IN' | 'OUT'>('IN');
    const [category, setCategory] = useState<string>(DUES_CATEGORY);
    const [memberId, setMemberId] = useState<string>('');
    const [amountStr, setAmountStr] = useState<string>(defaultAmount);
    const [description, setDescription] = useState<string>(`Iuran kas ${currentMonthLabel}`);

    // Right Panel State
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState<'ALL' | 'UNPAID' | 'PAID'>('ALL');
    const [divisionFilter, setDivisionFilter] = useState<string>('ALL');

    // Batch Selection State
    const [selectedIds, setSelectedIds] = useState<string[]>([]);
    const [batchAmountStr, setBatchAmountStr] = useState<string>(defaultAmount);
    const [batchDesc, setBatchDesc] = useState<string>(`Iuran kas ${currentMonthLabel}`);

    const parsedAmount = Math.max(0, Number.parseInt(amountStr || '0', 10) || 0);
    const estimatedBalance =
        txType === 'IN' ? currentBalance + parsedAmount : currentBalance - parsedAmount;
    const isInsufficientBalance = txType === 'OUT' && estimatedBalance < 0;

    const divisionOptions = useMemo(() => {
        const set = new Set<string>();
        for (const m of members) {
            if (m.divisionName) set.add(m.divisionName);
        }
        return Array.from(set).sort();
    }, [members]);

    const billedCount = members.filter((m) => m.duesState !== 'NOT_BILLED').length;
    const paidMembersCount = members.filter((m) => m.duesState === 'PAID').length;
    const compliancePct = billedCount > 0 ? Math.round((paidMembersCount / billedCount) * 100) : 0;

    const filteredMembers = useMemo(() => {
        const q = search.trim().toLowerCase();
        return members.filter((m) => {
            if (statusFilter === 'PAID' && m.duesState !== 'PAID') return false;
            if (statusFilter === 'UNPAID' && m.duesOwed === 0) return false;
            if (divisionFilter !== 'ALL' && m.divisionName !== divisionFilter) return false;
            if (!q) return true;
            return (
                m.fullName.toLowerCase().includes(q) ||
                m.barcodeId.toLowerCase().includes(q) ||
                (m.divisionName ?? '').toLowerCase().includes(q)
            );
        });
    }, [members, search, statusFilter, divisionFilter]);

    const handleTypeSwitch = (nextType: 'IN' | 'OUT') => {
        setTxType(nextType);
        setCategory(CASH_CATEGORIES[nextType][0]);
        if (nextType === 'OUT') {
            setMemberId('');
            setDescription('');
        } else {
            setAmountStr(defaultAmount);
            setDescription(`Iuran kas ${currentMonthLabel}`);
        }
    };

    const handleFormSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (parsedAmount <= 0) {
            toast.error('Nominal harus lebih dari Rp 0.');
            return;
        }
        if (isInsufficientBalance) {
            toast.error('Saldo kas tidak mencukupi untuk pengeluaran ini.');
            return;
        }

        startTransition(async () => {
            const res = await mutate(
                api.finance.transactions.$post({
                    json: {
                        type: txType,
                        category,
                        memberId: txType === 'IN' ? memberId : '',
                        amount: parsedAmount,
                        description,
                        sendReceipt,
                    },
                })
            );
            if (res.success) {
                toast.success(res.message);
                if (txType === 'OUT') {
                    setAmountStr('');
                    setDescription('');
                } else {
                    setMemberId('');
                    setAmountStr(defaultAmount);
                }
            } else {
                toast.error(res.message);
            }
        });
    };

    const selectMember = (id: string) => {
        setMemberId(id);
        const owed = members.find((m) => m.id === id)?.duesOwed;
        if (owed && category === DUES_CATEGORY) setAmountStr(String(owed));
    };

    const handleFillToForm = (member: MemberDuesStatusRow) => {
        setTxType('IN');
        setCategory(DUES_CATEGORY);
        setMemberId(member.id);
        setAmountStr(member.duesOwed > 0 ? String(member.duesOwed) : defaultAmount);
        setDescription(`Iuran kas ${currentMonthLabel}`);
        toast.info(`Data ${member.fullName} dimuat ke form.`);
    };

    const handleQuickPayOneClick = (member: MemberDuesStatusRow) => {
        startTransition(async () => {
            const res = await mutate(
                api.finance.transactions.$post({
                    json: {
                        type: 'IN',
                        category: DUES_CATEGORY,
                        memberId: member.id,
                        amount: member.duesOwed,
                        description: `Iuran kas ${currentMonthLabel}`,
                    },
                })
            );
            if (res.success) {
                toast.success(`${member.fullName} tercatat lunas (+${formatRupiah(member.duesOwed)}).`);
            } else {
                toast.error(res.message);
            }
        });
    };

    const toggleSelectMember = (id: string) => {
        setSelectedIds((prev) =>
            prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
        );
    };

    const selectAllVisibleUnpaid = () => {
        const unpaidVisible = filteredMembers
            .filter((m) => m.duesOwed > 0)
            .map((m) => m.id);
        setSelectedIds(unpaidVisible);
    };

    const handleBatchSubmit = () => {
        const batchAmount = Number.parseInt(batchAmountStr || '0', 10) || 0;
        startTransition(async () => {
            const res = await mutate(api.finance.dues.$post({ json: {
                memberIds: selectedIds,
                category: DUES_CATEGORY,
                amount: batchAmount,
                description: batchDesc,
                sendReceipt: sendBatchReceipts,
            } }));
            if (res.success) {
                toast.success(res.message);
                setSelectedIds([]);
            } else {
                toast.error(res.message);
            }
        });
    };

    return (
        <div className="grid gap-6">
            {/* Header */}
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-primary">
                        Workspace Bendahara
                    </div>
                    <h1 className="mt-2 font-heading text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                        Pendataan &amp; Kontrol Uang Kas
                    </h1>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                        Catat iuran anggota, pengeluaran operasional, input massal, dan pantau status pembayaran {currentMonthLabel}.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <DuesChargesDialog semesters={semesters} charges={charges} />
                    <Button render={<Link href="/finance" />} variant="outline" size="sm" className="gap-1.5 rounded-full">
                        <BarChart3 className="size-3.5" />
                        Dashboard Keuangan
                    </Button>
                    <Button render={<Link href="/finance/ledger" />} variant="outline" size="sm" className="gap-1.5 rounded-full">
                        <BookOpen className="size-3.5" />
                        Buku Besar
                    </Button>
                </div>
            </div>

            {currentCharge === null && (
                <p role="status" className="rounded-xl border border-border bg-muted/40 px-4 py-3 text-sm">
                    {currentMonthLabel} belum diberi tarif, jadi tidak ditagih. Gunakan Atur Tarif Iuran jika bulan ini seharusnya ditagih.
                </p>
            )}

            {/* 4 KPI Summary Cards */}
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <Card className="glass-card p-5">
                    <div className="flex items-center justify-between">
                        <div className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                            <Wallet className="size-4" />
                        </div>
                        <Badge variant="secondary" className="font-mono text-[10px]">
                            Saldo Kas
                        </Badge>
                    </div>
                    <div className="mt-3">
                        <p className="font-mono text-2xl font-bold text-foreground">{formatRupiah(currentBalance)}</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">Saldo Aktif Saat Ini</p>
                    </div>
                </Card>

                <Card className="glass-card p-5">
                    <div className="flex items-center justify-between">
                        <div className="flex size-9 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                            <ArrowUpRight className="size-4" />
                        </div>
                        <Badge variant="outline" className="font-mono text-[10px]">
                            {currentMonthLabel}
                        </Badge>
                    </div>
                    <div className="mt-3">
                        <p className="font-mono text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                            +{formatRupiah(thisMonthIn)}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">Pemasukan Bulan Ini</p>
                    </div>
                </Card>

                <Card className="glass-card p-5">
                    <div className="flex items-center justify-between">
                        <div className="flex size-9 items-center justify-center rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400">
                            <ArrowDownRight className="size-4" />
                        </div>
                        <Badge variant="outline" className="font-mono text-[10px]">
                            {thisMonthTxCount} mutasi
                        </Badge>
                    </div>
                    <div className="mt-3">
                        <p className="font-mono text-2xl font-bold text-rose-600 dark:text-rose-400">
                            -{formatRupiah(thisMonthOut)}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">Pengeluaran Bulan Ini</p>
                    </div>
                </Card>

                <Card className="glass-card p-5">
                    <div className="flex items-center justify-between">
                        <div className="flex size-9 items-center justify-center rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400">
                            <Users className="size-4" />
                        </div>
                        <Badge variant="default" className="font-mono text-[10px]">
                            {compliancePct}%
                        </Badge>
                    </div>
                    <div className="mt-3">
                        <p className="font-mono text-2xl font-bold text-foreground">
                            {paidMembersCount}/{billedCount}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">Anggota lunas sampai {currentMonthLabel}</p>
                    </div>
                </Card>
            </div>

            {/* 2-Column Split Workspace */}
            <div className="grid items-start gap-6 lg:grid-cols-12">
                {/* LEFT COLUMN: Modern Input Form */}
                <Card className="glass-card p-6 lg:col-span-5">
                    <div className="mb-4">
                        <h2 className="font-heading text-base font-semibold text-foreground">
                            Input Transaksi Kas
                        </h2>
                        <p className="text-xs text-muted-foreground">
                            Pencatatan atomik dengan penguncian saldo berjalan otomatis.
                        </p>
                    </div>

                    <form onSubmit={handleFormSubmit} className="grid gap-4">
                        {/* Segmented Type Toggle */}
                        <div className="grid grid-cols-2 gap-2 rounded-2xl border border-border/60 bg-muted/40 p-1">
                            <button
                                type="button"
                                onClick={() => handleTypeSwitch('IN')}
                                className={cn(
                                    'flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition-all',
                                    txType === 'IN'
                                        ? 'bg-emerald-600 text-white shadow-xs'
                                        : 'text-muted-foreground hover:text-foreground'
                                )}
                            >
                                <ArrowUpRight className="size-3.5" />
                                Kas Masuk (IN)
                            </button>
                            <button
                                type="button"
                                onClick={() => handleTypeSwitch('OUT')}
                                className={cn(
                                    'flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition-all',
                                    txType === 'OUT'
                                        ? 'bg-rose-600 text-white shadow-xs'
                                        : 'text-muted-foreground hover:text-foreground'
                                )}
                            >
                                <ArrowDownRight className="size-3.5" />
                                Kas Keluar (OUT)
                            </button>
                        </div>

                        {/* Category Select */}
                        <div className="grid gap-1.5">
                            <Label>Kategori Transaksi</Label>
                            <Select value={category} onValueChange={(v) => v && setCategory(v)}>
                                <SelectTrigger className="w-full">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {CASH_CATEGORIES[txType].map((cat) => (
                                        <SelectItem key={cat} value={cat}>
                                            {cat}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        {/* Member Select (only IN) */}
                        {txType === 'IN' && (
                            <div className="grid gap-1.5">
                                <Label>Anggota Pembayar (Opsional)</Label>
                                <Select value={memberId} onValueChange={(v) => selectMember(v ?? '')}>
                                    <SelectTrigger className="w-full">
                                        <SelectValue placeholder="Pilih anggota atau kosongkan untuk umum" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="">Tanpa anggota spesifik (Umum)</SelectItem>
                                        {members.map((m) => (
                                            <SelectItem key={m.id} value={m.id}>
                                                {m.fullName} ({m.barcodeId})
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        )}

                        {/* Nominal & Presets */}
                        <div className="grid gap-2">
                            <Label htmlFor="dues-amount">Nominal (Rp)</Label>
                            <Input
                                id="dues-amount"
                                type="number"
                                min={1}
                                step={500}
                                placeholder="Contoh: 10000"
                                value={amountStr}
                                onChange={(e) => setAmountStr(e.target.value)}
                                className="font-mono text-base font-semibold"
                                required
                            />
                            <div className="flex flex-wrap gap-1.5">
                                {PRESET_AMOUNTS.map((preset) => (
                                    <button
                                        key={preset}
                                        type="button"
                                        onClick={() => setAmountStr(String(preset))}
                                        className={cn(
                                            'rounded-full border px-2.5 py-1 font-mono text-[11px] transition-colors',
                                            parsedAmount === preset
                                                ? 'border-primary bg-primary/15 font-semibold text-primary'
                                                : 'border-border/60 bg-background/50 text-muted-foreground hover:text-foreground'
                                        )}
                                    >
                                        Rp {preset.toLocaleString('id-ID')}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Description */}
                        <div className="grid gap-1.5">
                            <Label htmlFor="dues-desc">Keterangan</Label>
                            <Input
                                id="dues-desc"
                                placeholder={
                                    txType === 'IN'
                                        ? `Contoh: Iuran kas ${currentMonthLabel}`
                                        : 'Contoh: Pembelian konsumsi rapat'
                                }
                                value={description}
                                onChange={(e) => setDescription(e.target.value)}
                                aria-describedby={txType === 'OUT' ? 'dues-desc-note' : undefined}
                                required
                            />
                            {txType === 'OUT' && (
                                <p id="dues-desc-note" className="text-[11px] text-muted-foreground">
                                    Terlihat oleh semua anggota. Jangan tulis nama atau data pribadi.
                                </p>
                            )}
                        </div>

                        {/* Live Balance Preview */}
                        <div
                            className={cn(
                                'rounded-xl border px-4 py-3 text-xs',
                                isInsufficientBalance
                                    ? 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                                    : 'border-border/60 bg-muted/30 text-muted-foreground'
                            )}
                        >
                            <div className="flex items-center justify-between">
                                <span>Saldo Saat Ini</span>
                                <span className="font-mono font-medium text-foreground">
                                    {formatRupiah(currentBalance)}
                                </span>
                            </div>
                            <div className="mt-1 flex items-center justify-between border-t border-border/40 pt-1">
                                <span>Estimasi Saldo Akhir</span>
                                <span
                                    className={cn(
                                        'font-mono font-bold',
                                        isInsufficientBalance ? 'text-rose-600 dark:text-rose-400' : 'text-primary'
                                    )}
                                >
                                    {formatRupiah(estimatedBalance)}
                                </span>
                            </div>
                            {isInsufficientBalance && (
                                <p className="mt-1.5 text-[11px] font-medium">
                                    Saldo kas tidak mencukupi untuk nominal pengeluaran ini.
                                </p>
                            )}
                        </div>

                        {canEmailReceipts && txType === 'IN' && memberId && (
                            <label className="flex items-center gap-2 text-xs text-muted-foreground">
                                <input
                                    type="checkbox"
                                    checked={sendReceipt}
                                    onChange={(e) => setSendReceipt(e.target.checked)}
                                    className="size-4 accent-primary"
                                />
                                Kirim bukti lewat email
                            </label>
                        )}

                        <Button
                            type="submit"
                            disabled={isPending || isInsufficientBalance}
                            className="w-full rounded-full"
                        >
                            {isPending ? 'Menyimpan Transaksi...' : 'Simpan Transaksi Kas'}
                        </Button>
                    </form>
                </Card>

                {/* RIGHT COLUMN: Checklist Anggota & Mutasi Terbaru */}
                <Card className="glass-card overflow-hidden p-0 lg:col-span-7">
                    <Tabs defaultValue="checklist" className="grid">
                        <div className="flex flex-col gap-3 border-b border-border/50 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                            <TabsList className="w-fit">
                                <TabsTrigger value="checklist" className="gap-1.5">
                                    <Users className="size-3.5" />
                                    Status Iuran ({paidMembersCount}/{billedCount})
                                </TabsTrigger>
                                <TabsTrigger value="recent" className="gap-1.5">
                                    <ReceiptText className="size-3.5" />
                                    Mutasi Terbaru ({recentTransactions.length})
                                </TabsTrigger>
                            </TabsList>

                            <Link
                                href="/finance/transactions"
                                className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                            >
                                Semua Log <ArrowUpRight className="size-3.5" />
                            </Link>
                        </div>

                        {/* TAB 1: CHECKLIST STATUS IURAN ANGGOTA */}
                        <TabsContent value="checklist" className="m-0 grid">
                            {/* Search & Filters */}
                            <div className="flex flex-col gap-3 border-b border-border/40 p-4">
                                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                                    <div className="relative flex-1">
                                        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                                        <Input
                                            placeholder="Cari nama atau barcode anggota..."
                                            value={search}
                                            onChange={(e) => setSearch(e.target.value)}
                                            className="h-9 pl-9 text-xs"
                                        />
                                    </div>
                                    <Select
                                        value={divisionFilter}
                                        onValueChange={(v) => setDivisionFilter(v ?? 'ALL')}
                                    >
                                        <SelectTrigger className="h-9 w-full text-xs sm:w-44">
                                            <SelectValue placeholder="Semua Divisi" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="ALL">Semua Divisi</SelectItem>
                                            {divisionOptions.map((div) => (
                                                <SelectItem key={div} value={div}>
                                                    {div}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    {(search.trim() !== '' || divisionFilter !== 'ALL') && (
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="sm"
                                            className="h-9 gap-1.5 text-xs text-muted-foreground hover:text-foreground"
                                            onClick={() => {
                                                setSearch('');
                                                setDivisionFilter('ALL');
                                            }}
                                        >
                                            <RotateCcw className="size-3.5" />
                                            Reset
                                        </Button>
                                    )}
                                </div>

                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="inline-flex items-center rounded-full border border-border/60 bg-muted/40 p-1">
                                        {(['ALL', 'UNPAID', 'PAID'] as const).map((mode) => (
                                            <button
                                                key={mode}
                                                type="button"
                                                onClick={() => setStatusFilter(mode)}
                                                className={cn(
                                                    'rounded-full px-3 py-1 text-[11px] font-medium transition-all',
                                                    statusFilter === mode
                                                        ? 'bg-card text-foreground shadow-xs font-semibold'
                                                        : 'text-muted-foreground hover:text-foreground'
                                                )}
                                            >
                                                {mode === 'ALL'
                                                    ? 'Semua'
                                                    : mode === 'UNPAID'
                                                      ? 'Belum Lunas'
                                                      : 'Lunas'}
                                            </button>
                                        ))}
                                    </div>

                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="xs"
                                        onClick={selectAllVisibleUnpaid}
                                        className="text-xs text-primary"
                                    >
                                        Pilih Semua Belum Lunas
                                    </Button>
                                </div>

                                {/* Batch Action Bar */}
                                {selectedIds.length > 0 && (
                                    <div className="flex flex-col gap-2.5 rounded-xl border border-primary/30 bg-primary/10 p-3 sm:flex-row sm:items-center sm:justify-between">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <Badge variant="default" className="font-mono text-xs">
                                                {selectedIds.length} dipilih
                                            </Badge>
                                            <Input
                                                type="number"
                                                min={1}
                                                value={batchAmountStr}
                                                onChange={(e) => setBatchAmountStr(e.target.value)}
                                                className="h-8 w-28 bg-background font-mono text-xs"
                                                aria-label="Nominal batch"
                                            />
                                            <Input
                                                value={batchDesc}
                                                onChange={(e) => setBatchDesc(e.target.value)}
                                                className="h-8 w-44 bg-background text-xs"
                                                placeholder="Keterangan batch"
                                                aria-label="Keterangan batch"
                                            />
                                            {canEmailReceipts && (
                                                <label className="flex items-center gap-2 text-xs text-muted-foreground">
                                                    <input
                                                        type="checkbox"
                                                        checked={sendBatchReceipts}
                                                        onChange={(e) => setSendBatchReceipts(e.target.checked)}
                                                        className="size-4 accent-primary"
                                                    />
                                                    Kirim bukti lewat email
                                                </label>
                                            )}
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="xs"
                                                onClick={() => setSelectedIds([])}
                                            >
                                                Batal
                                            </Button>
                                            <Button
                                                type="button"
                                                size="xs"
                                                disabled={isPending}
                                                onClick={handleBatchSubmit}
                                                className="gap-1 rounded-full"
                                            >
                                                <Sparkles className="size-3" />
                                                Catat Massal
                                            </Button>
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Member List */}
                            <div className="max-h-[520px] divide-y divide-border/40 overflow-y-auto">
                                {filteredMembers.length === 0 ? (
                                    <div className="flex h-36 items-center justify-center text-xs text-muted-foreground">
                                        Tidak ada anggota yang cocok dengan filter.
                                    </div>
                                ) : (
                                    filteredMembers.map((member) => {
                                        const isPaid = member.duesState === 'PAID';
                                        const isChecked = selectedIds.includes(member.id);
                                        return (
                                            <div
                                                key={member.id}
                                                className="flex flex-col gap-3 px-5 py-3.5 transition-colors hover:bg-muted/20 sm:flex-row sm:items-center sm:justify-between"
                                            >
                                                <div className="flex items-center gap-3 min-w-0">
                                                    <input
                                                        type="checkbox"
                                                        checked={isChecked}
                                                        onChange={() => toggleSelectMember(member.id)}
                                                        className="size-4 rounded border-border accent-primary"
                                                        aria-label={`Pilih ${member.fullName}`}
                                                    />
                                                    <div className="min-w-0">
                                                        <div className="flex flex-wrap items-center gap-2">
                                                            <span className="truncate text-sm font-medium text-foreground">
                                                                {member.fullName}
                                                            </span>
                                                            {member.divisionName && (
                                                                <Badge variant="outline" className="text-[10px]">
                                                                    {member.divisionName}
                                                                </Badge>
                                                            )}
                                                        </div>
                                                        <p className="font-mono text-[11px] text-muted-foreground">
                                                            {member.barcodeId}
                                                        </p>
                                                    </div>
                                                </div>

                                                <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
                                                    {isPaid ? (
                                                        <Badge
                                                            variant="secondary"
                                                            className="gap-1 bg-emerald-500/15 font-mono text-[11px] text-emerald-700 dark:text-emerald-300"
                                                        >
                                                            <CheckCircle2 className="size-3" />
                                                            Lunas
                                                        </Badge>
                                                    ) : (
                                                        <Badge
                                                            variant="outline"
                                                            className="gap-1 text-[11px] text-amber-600 dark:text-amber-400"
                                                        >
                                                            <Clock className="size-3" />
                                                            {duesLabel(member.duesState, member.duesOwed)}
                                                        </Badge>
                                                    )}

                                                    <Button
                                                        type="button"
                                                        variant="outline"
                                                        size="xs"
                                                        onClick={() => handleFillToForm(member)}
                                                    >
                                                        Isi ke Form
                                                    </Button>

                                                    {member.duesOwed > 0 && (
                                                        <Button
                                                            type="button"
                                                            size="xs"
                                                            disabled={isPending}
                                                            onClick={() => handleQuickPayOneClick(member)}
                                                            className="gap-1"
                                                        >
                                                            <Zap className="size-3" />
                                                            Catat Lunas
                                                        </Button>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })
                                )}
                            </div>
                        </TabsContent>

                        {/* TAB 2: MUTASI TERBARU */}
                        <TabsContent value="recent" className="m-0">
                            <div className="max-h-[580px] divide-y divide-border/40 overflow-y-auto">
                                {recentTransactions.length === 0 ? (
                                    <div className="flex h-40 items-center justify-center text-xs text-muted-foreground">
                                        Belum ada mutasi transaksi kas.
                                    </div>
                                ) : (
                                    recentTransactions.map((tx) => (
                                        <div
                                            key={tx.id}
                                            className="flex flex-col gap-3 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                                        >
                                            <div className="min-w-0">
                                                <div className="flex items-center gap-2">
                                                    <Badge
                                                        variant={tx.type === 'IN' ? 'default' : 'destructive'}
                                                        className="font-mono text-[10px]"
                                                    >
                                                        {tx.type}
                                                    </Badge>
                                                    <span className="text-xs font-semibold text-foreground">
                                                        {tx.category}
                                                    </span>
                                                    <span className="font-mono text-[10px] text-muted-foreground">
                                                        {formatDateShort(tx.transactionDate)}
                                                    </span>
                                                </div>
                                                <p className="mt-1 truncate text-xs text-muted-foreground">
                                                    {tx.description}
                                                    {tx.memberName ? ` · ${tx.memberName}` : ''}
                                                </p>
                                            </div>

                                            <div className="flex items-center justify-between gap-3 sm:shrink-0 sm:justify-end">
                                                <div className="text-right">
                                                    <p
                                                        className={cn(
                                                            'font-mono text-xs font-bold',
                                                            tx.type === 'IN'
                                                                ? 'text-emerald-600 dark:text-emerald-400'
                                                                : 'text-rose-600 dark:text-rose-400'
                                                        )}
                                                    >
                                                        {tx.type === 'IN' ? '+' : '-'}
                                                        {formatRupiah(tx.amount)}
                                                    </p>
                                                    <p className="font-mono text-[10px] text-muted-foreground">
                                                        Saldo: {formatRupiah(tx.balanceAfter)}
                                                    </p>
                                                </div>
                                                <PrintableReceiptDialog
                                                    transaction={{
                                                        id: tx.id,
                                                        type: tx.type,
                                                        amount: tx.amount,
                                                        category: tx.category,
                                                        transactionDate: tx.transactionDate,
                                                        note: tx.description,
                                                        member: tx.memberName
                                                            ? {
                                                                  fullName: tx.memberName,
                                                                  barcodeId: tx.memberBarcodeId,
                                                              }
                                                            : null,
                                                        recorder: tx.recorderName
                                                            ? { fullName: tx.recorderName }
                                                            : null,
                                                    }}
                                                    triggerLabel="Kuitansi"
                                                />
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>
                        </TabsContent>
                    </Tabs>
                </Card>
            </div>
        </div>
    );
}

