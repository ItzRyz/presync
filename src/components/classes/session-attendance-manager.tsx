'use client';

import { useState, useTransition } from 'react';
import { UserCheck, Users } from 'lucide-react';
import { toast } from 'sonner';
import { api, useMutate } from '@/lib/api-client';
import {
    ATTENDANCE_STATUS_LABELS,
    ATTENDANCE_STATUSES,
    type AttendanceStatus,
} from '@/lib/validation/attendance.schema';
import { Badge } from '@/components/ui/badge';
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
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

export type ActiveMemberOption = {
    id: string;
    fullName: string;
    barcodeId: string;
    divisionName: string | null;
};

export type SessionAttendanceRecord = {
    id: string;
    status: AttendanceStatus;
    scanMethod: 'QR_CODE' | 'BARCODE_128' | 'MANUAL';
    scannedAt: Date;
    user: {
        id: string;
        fullName: string;
        barcodeId: string;
    };
    isGuest: boolean;
};

const statusItems = ATTENDANCE_STATUSES.map((status) => ({
    value: status,
    label: ATTENDANCE_STATUS_LABELS[status],
}));

const statusBadgeVariant: Record<AttendanceStatus, 'default' | 'secondary' | 'outline'> = {
    PRESENT: 'default',
    LATE: 'secondary',
    EXCUSED: 'outline',
};

export function SessionAttendanceManager({
    sessionId,
    sessionTopic,
    sessionDate,
    attendances,
    activeMembers,
    canManage,
}: {
    sessionId: string;
    sessionTopic: string;
    sessionDate: string;
    attendances: SessionAttendanceRecord[];
    activeMembers: ActiveMemberOption[];
    canManage: boolean;
}) {
    const mutate = useMutate();
    const [listOpen, setListOpen] = useState(false);
    const [manualOpen, setManualOpen] = useState(false);
    const [selectedUserId, setSelectedUserId] = useState<string>(activeMembers[0]?.id ?? '');
    const [selectedStatus, setSelectedStatus] = useState<AttendanceStatus>('PRESENT');
    const [isPending, startTransition] = useTransition();

    const memberItems = activeMembers.map((m) => ({
        value: m.id,
        label: `${m.fullName} (${m.barcodeId})${m.divisionName ? ` · ${m.divisionName}` : ''}`,
    }));

    function handleManualSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        if (!selectedUserId) {
            toast.error('Pilih anggota terlebih dahulu.');
            return;
        }
        startTransition(async () => {
            const res = await mutate(api.attendance.$post({ json: {
                sessionId,
                userId: selectedUserId,
                status: selectedStatus,
            } }));
            if (res.success) {
                toast.success(res.message);
                setManualOpen(false);
            } else {
                toast.error(res.message);
            }
        });
    }

    function handleStatusChange(attendanceId: string, nextStatus: AttendanceStatus) {
        startTransition(async () => {
            const res = await mutate(api.attendance[':id'].$patch({ param: { id: attendanceId }, json: { status: nextStatus } }));
            if (res.success) {
                toast.success(res.message);
            } else {
                toast.error(res.message);
            }
        });
    }

    return (
        <div className="inline-flex flex-wrap items-center gap-1.5">
            <Dialog open={listOpen} onOpenChange={setListOpen}>
                <DialogTrigger render={<Button variant="outline" size="sm" />}>
                    <Users className="size-3.5" />
                    Daftar Hadir ({attendances.length})
                </DialogTrigger>
                <DialogContent className="sm:max-w-2xl">
                    <DialogHeader>
                        <DialogTitle>Daftar Kehadiran: {sessionTopic}</DialogTitle>
                        <DialogDescription>
                            Tanggal sesi: {sessionDate} · Total tercatat: {attendances.length} anggota
                        </DialogDescription>
                    </DialogHeader>
                    <div className="max-h-96 overflow-y-auto">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Anggota</TableHead>
                                    <TableHead>Barcode ID</TableHead>
                                    <TableHead>Metode</TableHead>
                                    <TableHead>Status Kehadiran</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {attendances.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={4} className="text-center text-muted-foreground">
                                            Belum ada peserta tercatat pada sesi ini.
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    attendances.map((a) => (
                                        <TableRow key={a.id}>
                                            <TableCell className="font-medium">
                                                {a.user.fullName}
                                                {a.isGuest && (
                                                    <Badge variant="outline" className="ml-2">
                                                        Tamu
                                                    </Badge>
                                                )}
                                            </TableCell>
                                            <TableCell className="font-mono text-xs">{a.user.barcodeId}</TableCell>
                                            <TableCell>
                                                <Badge variant="outline">{a.scanMethod}</Badge>
                                            </TableCell>
                                            <TableCell>
                                                {canManage ? (
                                                    <Select
                                                        items={statusItems}
                                                        value={a.status}
                                                        disabled={isPending}
                                                        onValueChange={(val) => {
                                                            if (val) {
                                                                handleStatusChange(a.id, val as AttendanceStatus);
                                                            }
                                                        }}
                                                    >
                                                        <SelectTrigger className="h-8 w-44 text-xs">
                                                            <SelectValue />
                                                        </SelectTrigger>
                                                        <SelectContent>
                                                            {statusItems.map((item) => (
                                                                <SelectItem key={item.value} value={item.value}>
                                                                    {item.label}
                                                                </SelectItem>
                                                            ))}
                                                        </SelectContent>
                                                    </Select>
                                                ) : (
                                                    <Badge variant={statusBadgeVariant[a.status]}>
                                                        {ATTENDANCE_STATUS_LABELS[a.status]}
                                                    </Badge>
                                                )}
                                            </TableCell>
                                        </TableRow>
                                    ))
                                )}
                            </TableBody>
                        </Table>
                    </div>
                </DialogContent>
            </Dialog>

            {canManage && (
                <Dialog open={manualOpen} onOpenChange={setManualOpen}>
                    <DialogTrigger render={<Button variant="outline" size="sm" />}>
                        <UserCheck className="size-3.5" />
                        Input Absensi Manual
                    </DialogTrigger>
                    <DialogContent>
                        <DialogHeader>
                            <DialogTitle>Input Absensi Manual</DialogTitle>
                            <DialogDescription>
                                Sesi: {sessionTopic} ({sessionDate}). Jika anggota sudah tercatat di sesi ini, statusnya akan diperbarui.
                            </DialogDescription>
                        </DialogHeader>
                        <form onSubmit={handleManualSubmit} className="grid gap-3">
                            <div className="grid gap-1.5">
                                <Label>Anggota Aktif</Label>
                                <Select
                                    items={memberItems}
                                    value={selectedUserId}
                                    onValueChange={(val) => {
                                        if (val) setSelectedUserId(val);
                                    }}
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
                            <div className="grid gap-1.5">
                                <Label>Status Kehadiran</Label>
                                <Select
                                    items={statusItems}
                                    value={selectedStatus}
                                    onValueChange={(val) => {
                                        if (val) setSelectedStatus(val as AttendanceStatus);
                                    }}
                                >
                                    <SelectTrigger className="w-full">
                                        <SelectValue placeholder="Pilih status" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {statusItems.map((item) => (
                                            <SelectItem key={item.value} value={item.value}>
                                                {item.label}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <DialogFooter>
                                <Button type="submit" disabled={isPending || !selectedUserId}>
                                    {isPending ? 'Menyimpan...' : 'Simpan Absensi'}
                                </Button>
                            </DialogFooter>
                        </form>
                    </DialogContent>
                </Dialog>
            )}
        </div>
    );
}
