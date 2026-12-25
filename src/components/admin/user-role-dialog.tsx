'use client';

import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { api, useMutate } from '@/lib/api-client';
import type { RoleCode } from '@/lib/rbac';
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

const ALL_ROLES: { code: RoleCode; label: string; description: string }[] = [
    { code: 'MEMBER', label: 'MEMBER', description: 'Anggota aktif (Kartu Anggota & Riwayat Absensi)' },
    { code: 'CLASS_MANAGER', label: 'CLASS_MANAGER', description: 'Kelola kelas, buka sesi, & kamera scan absensi' },
    { code: 'TREASURER', label: 'TREASURER', description: 'Bendahara: input iuran & pengeluaran kas' },
    { code: 'ADMIN', label: 'ADMIN', description: 'Akses penuh seluruh modul & manajemen role' },
];

export function UserRoleDialog({
    userId,
    fullName,
    currentRoles,
    availableRoles,
}: {
    userId: string;
    fullName: string;
    currentRoles: RoleCode[];
    availableRoles?: { code: string; name: string; description: string | null }[];
}) {
    const mutate = useMutate();
    const [open, setOpen] = useState(false);
    const [selected, setSelected] = useState<RoleCode[]>(currentRoles);
    const [isPending, startTransition] = useTransition();

    const roleOptions = availableRoles && availableRoles.length > 0
        ? availableRoles.map((r) => ({
              code: r.code as RoleCode,
              label: r.name,
              description: r.description ?? '',
          }))
        : ALL_ROLES;

    function toggleRole(code: RoleCode) {
        setSelected((prev) =>
            prev.includes(code) ? prev.filter((r) => r !== code) : [...prev, code]
        );
    }

    function handleSave() {
        startTransition(async () => {
            const res = await mutate(api.admin.users.roles.$put({ json: { userId, roleCodes: selected } }));
            if (res.success) {
                toast.success(res.message);
                setOpen(false);
            } else {
                toast.error(res.message);
            }
        });
    }

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger render={<Button variant="outline" size="sm" />}>
                Atur Role
            </DialogTrigger>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Atur Multi-Role: {fullName}</DialogTitle>
                    <DialogDescription>
                        Satu pengguna dapat memiliki beberapa role sekaligus (Dynamic RBAC).
                    </DialogDescription>
                </DialogHeader>
                <div className="grid gap-3 py-2 max-h-[60vh] overflow-y-auto pr-1">
                    {roleOptions.map((role) => {
                        const checked = selected.includes(role.code);
                        return (
                            <label
                                key={role.code}
                                className="flex cursor-pointer items-start gap-2.5 rounded-md border p-2.5 hover:bg-muted/40"
                            >
                                <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => toggleRole(role.code)}
                                    className="mt-0.5 size-4"
                                />
                                <div className="grid gap-0.5">
                                    <div className="flex items-center gap-1.5">
                                        <Label className="cursor-pointer font-medium text-xs">{role.label}</Label>
                                        <span className="font-mono text-[10px] text-muted-foreground">({role.code})</span>
                                    </div>
                                    {role.description && (
                                        <p className="text-xs text-muted-foreground">{role.description}</p>
                                    )}
                                </div>
                            </label>
                        );
                    })}
                </div>
                <DialogFooter>
                    <Button onClick={handleSave} disabled={isPending || selected.length === 0}>
                        {isPending ? 'Menyimpan...' : 'Simpan Perubahan'}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
