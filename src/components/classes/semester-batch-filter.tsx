'use client';

import { useTransition } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';

interface FilterOption {
    id: string;
    name: string;
    code?: string;
    isActive?: boolean;
}

export function SemesterBatchFilter({
    semesters,
    batches,
    selectedSemesterId,
    selectedBatchId,
    showBatchFilter = true,
}: {
    semesters: FilterOption[];
    batches?: FilterOption[];
    selectedSemesterId: string;
    selectedBatchId?: string;
    showBatchFilter?: boolean;
}) {
    const router = useRouter();
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const [isPending, startTransition] = useTransition();

    const semesterItems = [
        { value: 'ALL', label: 'Semua Semester' },
        ...semesters.map((s) => ({
            value: s.id,
            label: s.isActive ? `${s.name} (Aktif)` : s.name,
        })),
    ];

    const batchItems = [
        { value: 'ALL', label: 'Semua Batch' },
        ...(batches ?? []).map((b) => ({
            value: b.id,
            label: `${b.code} — ${b.name}`,
        })),
    ];

    const updateParam = (key: string, value: string) => {
        const params = new URLSearchParams(searchParams.toString());
        params.set(key, value);
        startTransition(() => {
            router.push(`${pathname}?${params.toString()}`);
        });
    };

    return (
        <div className="flex flex-wrap items-center gap-2">
            <Select
                value={selectedSemesterId}
                items={semesterItems}
                disabled={isPending}
                onValueChange={(val) => updateParam('semester', val ?? 'ALL')}
            >
                <SelectTrigger className="h-9 w-[220px]" aria-label="Filter Semester">
                    <SelectValue placeholder="Pilih Semester" />
                </SelectTrigger>
                <SelectContent>
                    {semesterItems.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                            {opt.label}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>

            {showBatchFilter && batches && (
                <Select
                    value={selectedBatchId ?? 'ALL'}
                    items={batchItems}
                    disabled={isPending}
                    onValueChange={(val) => updateParam('batch', val ?? 'ALL')}
                >
                    <SelectTrigger className="h-9 w-[190px]" aria-label="Filter Batch">
                        <SelectValue placeholder="Pilih Batch" />
                    </SelectTrigger>
                    <SelectContent>
                        {batchItems.map((opt) => (
                            <SelectItem key={opt.value} value={opt.value}>
                                {opt.label}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            )}
        </div>
    );
}

