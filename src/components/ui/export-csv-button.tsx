'use client';

import { Download } from 'lucide-react';
import { Button } from '@/components/ui/button';

export interface ExportCsvButtonProps {
    filename: string;
    headers: string[];
    rows: (string | number | null | undefined)[][];
    label?: string;
    variant?: 'default' | 'outline' | 'secondary' | 'ghost';
    size?: 'default' | 'sm' | 'lg' | 'icon' | 'xs';
    className?: string;
}

function escapeCsvField(field: string | number | null | undefined): string {
    if (field === null || field === undefined) return '""';
    const str = String(field);
    if (/[",\n\r]/.test(str)) {
        return `"${str.replace(/"/g, '""')}"`;
    }
    return `"${str}"`;
}

export function ExportCsvButton({
    filename,
    headers,
    rows,
    label = 'Ekspor CSV',
    variant = 'outline',
    size = 'sm',
    className,
}: ExportCsvButtonProps) {
    const handleExport = () => {
        const csvContent = [
            headers.map(escapeCsvField).join(','),
            ...rows.map((row) => row.map(escapeCsvField).join(',')),
        ].join('\r\n');

        // Prepend UTF-8 BOM so Excel opens indonesian characters / special formatting correctly
        const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.setAttribute('download', filename.endsWith('.csv') ? filename : `${filename}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    return (
        <Button
            type="button"
            variant={variant}
            size={size}
            onClick={handleExport}
            className={className}
        >
            <Download className="size-3.5" aria-hidden="true" />
            <span>{label}</span>
        </Button>
    );
}
