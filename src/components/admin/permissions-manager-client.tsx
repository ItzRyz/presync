'use client';

import { Fragment, useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
    Check,
    Lock,
    Pencil,
    Plus,
    Power,
    Search,
    ShieldCheck,
    Trash2,
    UserCog,
    X,
} from 'lucide-react';
import {
    createAppMenuAction,
    deleteAppMenuAction,
    setUserMenuOverrideAction,
    toggleRoleMenuPermissionAction,
    updateAppMenuAction,
} from '@/lib/actions/permissions.actions';
import type {
    AppMenuRow,
    PermissionRoleRow,
    PermissionUserRow,
    RoleMenuPermissionRow,
    UserMenuOverrideRow,
} from '@/lib/db/queries/permissions';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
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
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';

interface PermissionsManagerClientProps {
    menus: AppMenuRow[];
    roles: PermissionRoleRow[];
    rolePermissions: RoleMenuPermissionRow[];
    users: PermissionUserRow[];
    userOverrides: UserMenuOverrideRow[];
}

const GROUP_ORDER = ['main', 'classes', 'finance', 'admin'] as const;

const GROUP_LABELS: Record<string, string> = {
    main: 'Utama',
    classes: 'Kelas & Presensi',
    finance: 'Keuangan',
    admin: 'Admin Console',
};

export function PermissionsManagerClient({
    menus,
    roles,
    rolePermissions,
    users,
    userOverrides,
}: PermissionsManagerClientProps) {
    const router = useRouter();
    const [isPending, startTransition] = useTransition();

    // Matrix filter states
    const [menuSearch, setMenuSearch] = useState('');
    const [groupFilter, setGroupFilter] = useState<'ALL' | 'main' | 'classes' | 'finance' | 'admin'>('ALL');

    // User Override state
    const [userSearch, setUserSearch] = useState('');
    const [selectedUserId, setSelectedUserId] = useState<string>(users[0]?.id ?? '');

    // Menu CRUD Dialog states
    const [createOpen, setCreateOpen] = useState(false);
    const [newKey, setNewKey] = useState('');
    const [newLabel, setNewLabel] = useState('');
    const [newHref, setNewHref] = useState('/');
    const [newGroup, setNewGroup] = useState<'main' | 'classes' | 'finance' | 'admin'>('main');
    const [newOrder, setNewOrder] = useState('50');
    const [newActive, setNewActive] = useState(true);

    const [editTarget, setEditTarget] = useState<AppMenuRow | null>(null);
    const [editLabel, setEditLabel] = useState('');
    const [editHref, setEditHref] = useState('');
    const [editGroup, setEditGroup] = useState<'main' | 'classes' | 'finance' | 'admin'>('main');
    const [editOrder, setEditOrder] = useState('0');
    const [editActive, setEditActive] = useState(true);

    const [deleteTarget, setDeleteTarget] = useState<AppMenuRow | null>(null);

    // Lookup map for Role × Menu permissions
    const rolePermSet = useMemo(() => {
        const set = new Set<string>();
        for (const rp of rolePermissions) {
            if (rp.canAccess) set.add(`${rp.roleId}:${rp.menuId}`);
        }
        return set;
    }, [rolePermissions]);

    // Lookup map for User Overrides
    const userOverrideMap = useMemo(() => {
        const map = new Map<string, 'ALLOW' | 'DENY'>();
        for (const uo of userOverrides) {
            map.set(`${uo.userId}:${uo.menuId}`, uo.effect);
        }
        return map;
    }, [userOverrides]);

    // Filtered and grouped menus for unified matrix
    const groupedMenus = useMemo(() => {
        const q = menuSearch.trim().toLowerCase();
        const filtered = menus.filter((m) => {
            if (groupFilter !== 'ALL' && m.groupKey !== groupFilter) return false;
            if (!q) return true;
            return (
                m.label.toLowerCase().includes(q) ||
                m.key.toLowerCase().includes(q) ||
                m.href.toLowerCase().includes(q)
            );
        });

        const groups = new Map<string, AppMenuRow[]>();
        for (const key of GROUP_ORDER) {
            groups.set(key, []);
        }
        for (const m of filtered) {
            const list = groups.get(m.groupKey) ?? [];
            list.push(m);
            groups.set(m.groupKey, list);
        }

        return Array.from(groups.entries()).filter(([, list]) => list.length > 0);
    }, [menus, menuSearch, groupFilter]);

    const filteredUsers = useMemo(() => {
        const q = userSearch.trim().toLowerCase();
        if (!q) return users;
        return users.filter(
            (u) =>
                u.fullName.toLowerCase().includes(q) ||
                u.email.toLowerCase().includes(q) ||
                u.barcodeId.toLowerCase().includes(q)
        );
    }, [users, userSearch]);

    const selectedUser = useMemo(
        () => users.find((u) => u.id === selectedUserId) ?? users[0] ?? null,
        [users, selectedUserId]
    );

    const handleToggleRoleMenu = (role: PermissionRoleRow, menu: AppMenuRow, currentAllowed: boolean) => {
        if (role.code === 'ADMIN' && menu.key.startsWith('admin.')) {
            toast.info('Role ADMIN selalu memiliki akses ke menu Admin Console (anti-lockout).');
            return;
        }
        startTransition(async () => {
            const res = await toggleRoleMenuPermissionAction({
                roleId: role.id,
                menuId: menu.id,
                canAccess: !currentAllowed,
            });
            if (res.success) {
                toast.success(res.message);
                router.refresh();
            } else {
                toast.error(res.message);
            }
        });
    };

    const handleToggleMenuActive = (menu: AppMenuRow) => {
        if (menu.key === 'admin.permissions' && menu.isActive) {
            toast.info('Menu Hak Akses Menu tidak dapat dinonaktifkan.');
            return;
        }
        startTransition(async () => {
            const res = await updateAppMenuAction({
                id: menu.id,
                label: menu.label,
                href: menu.href,
                groupKey: (['main', 'classes', 'finance', 'admin'].includes(menu.groupKey)
                    ? menu.groupKey
                    : 'main') as 'main' | 'classes' | 'finance' | 'admin',
                sortOrder: menu.sortOrder,
                isActive: !menu.isActive,
            });
            if (res.success) {
                toast.success(
                    !menu.isActive
                        ? `Menu "${menu.label}" diaktifkan.`
                        : `Menu "${menu.label}" dinonaktifkan.`
                );
                router.refresh();
            } else {
                toast.error(res.message);
            }
        });
    };

    const handleSetUserOverride = (
        user: PermissionUserRow,
        menu: AppMenuRow,
        effect: 'INHERIT' | 'ALLOW' | 'DENY'
    ) => {
        if (user.roleCodes.includes('ADMIN') && menu.key.startsWith('admin.') && effect === 'DENY') {
            toast.info('Akun ADMIN tidak dapat diblokir dari Admin Console.');
            return;
        }
        startTransition(async () => {
            const res = await setUserMenuOverrideAction({
                userId: user.id,
                menuId: menu.id,
                effect,
            });
            if (res.success) {
                toast.success(res.message);
                router.refresh();
            } else {
                toast.error(res.message);
            }
        });
    };

    const handleCreateMenu = (e: React.FormEvent) => {
        e.preventDefault();
        startTransition(async () => {
            const res = await createAppMenuAction({
                key: newKey.trim().toLowerCase(),
                label: newLabel.trim(),
                href: newHref.trim(),
                groupKey: newGroup,
                sortOrder: Number.parseInt(newOrder || '0', 10) || 0,
                isActive: newActive,
            });
            if (res.success) {
                toast.success(res.message);
                setCreateOpen(false);
                setNewKey('');
                setNewLabel('');
                setNewHref('/');
                router.refresh();
            } else {
                toast.error(res.message);
            }
        });
    };

    const openEditMenu = (menu: AppMenuRow) => {
        setEditTarget(menu);
        setEditLabel(menu.label);
        setEditHref(menu.href);
        setEditGroup(
            (['main', 'classes', 'finance', 'admin'].includes(menu.groupKey)
                ? menu.groupKey
                : 'main') as 'main' | 'classes' | 'finance' | 'admin'
        );
        setEditOrder(String(menu.sortOrder));
        setEditActive(menu.isActive);
    };

    const handleUpdateMenu = (e: React.FormEvent) => {
        e.preventDefault();
        if (!editTarget) return;
        startTransition(async () => {
            const res = await updateAppMenuAction({
                id: editTarget.id,
                label: editLabel.trim(),
                href: editHref.trim(),
                groupKey: editGroup,
                sortOrder: Number.parseInt(editOrder || '0', 10) || 0,
                isActive: editActive,
            });
            if (res.success) {
                toast.success(res.message);
                setEditTarget(null);
                router.refresh();
            } else {
                toast.error(res.message);
            }
        });
    };

    const handleDeleteMenu = () => {
        if (!deleteTarget) return;
        startTransition(async () => {
            const res = await deleteAppMenuAction(deleteTarget.id);
            if (res.success) {
                toast.success(res.message);
                setDeleteTarget(null);
                router.refresh();
            } else {
                toast.error(res.message);
            }
        });
    };

    const totalFilteredMenus = groupedMenus.reduce((acc, [, list]) => acc + list.length, 0);

    return (
        <div className="grid gap-6">
            <div>
                <h2 className="font-heading text-xl font-bold tracking-tight text-foreground">
                    Advanced RBAC &amp; Manajemen Menu Database
                </h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                    Atur katalog menu, izin akses per Role dalam satu matriks terpadu, serta override khusus per Pengguna.
                </p>
            </div>

            <Tabs defaultValue="matrix" className="grid gap-4">
                <TabsList className="w-fit">
                    <TabsTrigger value="matrix" className="gap-1.5">
                        <ShieldCheck className="size-3.5" />
                        Matriks &amp; Katalog Menu
                    </TabsTrigger>
                    <TabsTrigger value="users" className="gap-1.5">
                        <UserCog className="size-3.5" />
                        Override Per User
                    </TabsTrigger>
                </TabsList>

                {/* TAB 1: UNIFIED ROLE x MENU MATRIX + CATALOG CRUD */}
                <TabsContent value="matrix">
                    <Card className="glass-card overflow-hidden p-0">
                        {/* Unified Toolbar */}
                        <div className="flex flex-col gap-3 border-b border-border/50 p-4 lg:flex-row lg:items-center lg:justify-between">
                            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                                <div className="relative w-full sm:w-64">
                                    <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                                    <Input
                                        placeholder="Cari label, key, atau URL..."
                                        value={menuSearch}
                                        onChange={(e) => setMenuSearch(e.target.value)}
                                        className="pl-9"
                                    />
                                </div>

                                <div className="inline-flex flex-wrap items-center gap-1 rounded-full border border-border/60 bg-muted/40 p-1">
                                    {(['ALL', ...GROUP_ORDER] as const).map((g) => (
                                        <button
                                            key={g}
                                            type="button"
                                            onClick={() => setGroupFilter(g)}
                                            className={cn(
                                                'rounded-full px-3 py-1 text-[11px] font-medium transition-all',
                                                groupFilter === g
                                                    ? 'bg-card text-foreground shadow-xs font-semibold'
                                                    : 'text-muted-foreground hover:text-foreground'
                                            )}
                                        >
                                            {g === 'ALL' ? 'Semua' : GROUP_LABELS[g]}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="flex items-center justify-between gap-3 sm:justify-end">
                                <span className="text-xs text-muted-foreground">
                                    {totalFilteredMenus} dari {menus.length} menu
                                </span>

                                <Dialog open={createOpen} onOpenChange={setCreateOpen}>
                                    <DialogTrigger
                                        render={
                                            <Button size="sm" className="gap-1.5 rounded-full">
                                                <Plus className="size-3.5" />
                                                Tambah Menu
                                            </Button>
                                        }
                                    />
                                    <DialogContent className="sm:max-w-md">
                                        <DialogHeader>
                                            <DialogTitle>Tambah Menu Web Baru</DialogTitle>
                                            <DialogDescription>
                                                Daftarkan key menu, label, URL tujuan, dan grup navigasi ke database.
                                            </DialogDescription>
                                        </DialogHeader>
                                        <form onSubmit={handleCreateMenu} className="grid gap-4 py-2">
                                            <div className="grid gap-1.5">
                                                <Label htmlFor="menu-key">Key Menu (Unik)</Label>
                                                <Input
                                                    id="menu-key"
                                                    placeholder="contoh: finance.report"
                                                    value={newKey}
                                                    onChange={(e) => setNewKey(e.target.value)}
                                                    required
                                                />
                                            </div>
                                            <div className="grid gap-1.5">
                                                <Label htmlFor="menu-label">Label Tampilan</Label>
                                                <Input
                                                    id="menu-label"
                                                    placeholder="Laporan Keuangan"
                                                    value={newLabel}
                                                    onChange={(e) => setNewLabel(e.target.value)}
                                                    required
                                                />
                                            </div>
                                            <div className="grid gap-1.5">
                                                <Label htmlFor="menu-href">URL / Href</Label>
                                                <Input
                                                    id="menu-href"
                                                    placeholder="/finance/report"
                                                    value={newHref}
                                                    onChange={(e) => setNewHref(e.target.value)}
                                                    required
                                                />
                                            </div>
                                            <div className="grid grid-cols-2 gap-3">
                                                <div className="grid gap-1.5">
                                                    <Label>Grup Navigasi</Label>
                                                    <Select
                                                        value={newGroup}
                                                        onValueChange={(v) =>
                                                            setNewGroup(
                                                                (v as 'main' | 'classes' | 'finance' | 'admin') ??
                                                                    'main'
                                                            )
                                                        }
                                                    >
                                                        <SelectTrigger>
                                                            <SelectValue />
                                                        </SelectTrigger>
                                                        <SelectContent>
                                                            <SelectItem value="main">Utama</SelectItem>
                                                            <SelectItem value="classes">Kelas &amp; Presensi</SelectItem>
                                                            <SelectItem value="finance">Keuangan</SelectItem>
                                                            <SelectItem value="admin">Admin Console</SelectItem>
                                                        </SelectContent>
                                                    </Select>
                                                </div>
                                                <div className="grid gap-1.5">
                                                    <Label htmlFor="menu-order">Urutan (Sort Order)</Label>
                                                    <Input
                                                        id="menu-order"
                                                        type="number"
                                                        value={newOrder}
                                                        onChange={(e) => setNewOrder(e.target.value)}
                                                    />
                                                </div>
                                            </div>
                                            <label className="flex items-center gap-2 text-xs text-foreground">
                                                <input
                                                    type="checkbox"
                                                    checked={newActive}
                                                    onChange={(e) => setNewActive(e.target.checked)}
                                                    className="size-4 accent-primary"
                                                />
                                                Menu Aktif
                                            </label>
                                            <DialogFooter>
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    onClick={() => setCreateOpen(false)}
                                                >
                                                    Batal
                                                </Button>
                                                <Button type="submit" disabled={isPending}>
                                                    Simpan Menu
                                                </Button>
                                            </DialogFooter>
                                        </form>
                                    </DialogContent>
                                </Dialog>
                            </div>
                        </div>

                        {/* Unified Grouped Table */}
                        <div className="overflow-x-auto">
                            <Table>
                                <TableHeader>
                                    <TableRow className="border-border/50 hover:bg-transparent">
                                        <TableHead className="min-w-64 pl-5">Menu &amp; Endpoint</TableHead>
                                        {roles.map((r) => (
                                            <TableHead key={r.id} className="w-28 text-center">
                                                <Badge variant="outline" className="font-mono text-[10px]">
                                                    {r.code}
                                                </Badge>
                                            </TableHead>
                                        ))}
                                        <TableHead className="w-28 text-center">Status</TableHead>
                                        <TableHead className="w-24 pr-5 text-right">Aksi</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {groupedMenus.length === 0 ? (
                                        <TableRow>
                                            <TableCell
                                                colSpan={roles.length + 3}
                                                className="h-28 text-center text-xs text-muted-foreground"
                                            >
                                                Tidak ada menu yang cocok dengan filter pencarian.
                                            </TableCell>
                                        </TableRow>
                                    ) : (
                                        groupedMenus.map(([groupKey, groupList]) => (
                                            <Fragment key={groupKey}>
                                                <TableRow className="border-border/40 bg-muted/35 hover:bg-muted/35">
                                                    <TableCell
                                                        colSpan={roles.length + 3}
                                                        className="px-5 py-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground"
                                                    >
                                                        {GROUP_LABELS[groupKey] ?? groupKey} ({groupList.length})
                                                    </TableCell>
                                                </TableRow>

                                                {groupList.map((menu) => (
                                                    <TableRow
                                                        key={menu.id}
                                                        className={cn(
                                                            'border-border/40 transition-colors',
                                                            !menu.isActive && 'opacity-60'
                                                        )}
                                                    >
                                                        <TableCell className="pl-5">
                                                            <div className="flex items-start gap-2.5">
                                                                <span className="mt-0.5 rounded-md border border-border/60 bg-muted/50 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                                                                    #{menu.sortOrder}
                                                                </span>
                                                                <div className="min-w-0">
                                                                    <p className="text-sm font-medium text-foreground">
                                                                        {menu.label}
                                                                    </p>
                                                                    <p className="font-mono text-[11px] text-muted-foreground">
                                                                        {menu.key} &bull; {menu.href}
                                                                    </p>
                                                                </div>
                                                            </div>
                                                        </TableCell>

                                                        {roles.map((role) => {
                                                            const isLockedAdmin =
                                                                role.code === 'ADMIN' &&
                                                                menu.key.startsWith('admin.');
                                                            const allowed =
                                                                isLockedAdmin ||
                                                                rolePermSet.has(`${role.id}:${menu.id}`);

                                                            return (
                                                                <TableCell key={role.id} className="text-center">
                                                                    <button
                                                                        type="button"
                                                                        disabled={isPending || isLockedAdmin}
                                                                        onClick={() =>
                                                                            handleToggleRoleMenu(
                                                                                role,
                                                                                menu,
                                                                                allowed
                                                                            )
                                                                        }
                                                                        title={
                                                                            isLockedAdmin
                                                                                ? 'Terkunci untuk ADMIN (Anti-lockout)'
                                                                                : allowed
                                                                                  ? 'Diizinkan — klik untuk cabut'
                                                                                  : 'Ditolak — klik untuk izinkan'
                                                                        }
                                                                        className={cn(
                                                                            'inline-flex size-8 items-center justify-center rounded-lg border transition-all',
                                                                            allowed
                                                                                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                                                                                : 'border-border/60 bg-muted/30 text-muted-foreground hover:border-primary/40',
                                                                            isLockedAdmin &&
                                                                                'opacity-70 cursor-not-allowed'
                                                                        )}
                                                                    >
                                                                        {isLockedAdmin ? (
                                                                            <Lock className="size-3.5" />
                                                                        ) : allowed ? (
                                                                            <Check className="size-4" />
                                                                        ) : (
                                                                            <X className="size-3.5 opacity-50" />
                                                                        )}
                                                                    </button>
                                                                </TableCell>
                                                            );
                                                        })}

                                                        <TableCell className="text-center">
                                                            <button
                                                                type="button"
                                                                disabled={
                                                                    isPending ||
                                                                    (menu.key === 'admin.permissions' &&
                                                                        menu.isActive)
                                                                }
                                                                onClick={() => handleToggleMenuActive(menu)}
                                                                title="Klik untuk aktif/nonaktifkan menu"
                                                                className={cn(
                                                                    'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-all',
                                                                    menu.isActive
                                                                        ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/20'
                                                                        : 'border-border/60 bg-muted/40 text-muted-foreground hover:text-foreground'
                                                                )}
                                                            >
                                                                <Power className="size-3" />
                                                                {menu.isActive ? 'Aktif' : 'Nonaktif'}
                                                            </button>
                                                        </TableCell>

                                                        <TableCell className="pr-5 text-right">
                                                            <div className="inline-flex items-center gap-1">
                                                                <Button
                                                                    variant="ghost"
                                                                    size="icon-sm"
                                                                    onClick={() => openEditMenu(menu)}
                                                                    title="Edit Menu"
                                                                >
                                                                    <Pencil className="size-3.5" />
                                                                </Button>
                                                                <Button
                                                                    variant="ghost"
                                                                    size="icon-sm"
                                                                    disabled={menu.key === 'admin.permissions'}
                                                                    className="text-destructive hover:text-destructive disabled:opacity-30"
                                                                    onClick={() => setDeleteTarget(menu)}
                                                                    title="Hapus Menu"
                                                                >
                                                                    <Trash2 className="size-3.5" />
                                                                </Button>
                                                            </div>
                                                        </TableCell>
                                                    </TableRow>
                                                ))}
                                            </Fragment>
                                        ))
                                    )}
                                </TableBody>
                            </Table>
                        </div>
                    </Card>
                </TabsContent>

                {/* TAB 2: OVERRIDE PER USER */}
                <TabsContent value="users">
                    <div className="grid items-start gap-6 lg:grid-cols-12">
                        {/* User List */}
                        <Card className="glass-card overflow-hidden p-0 lg:col-span-4">
                            <div className="border-b border-border/50 p-4">
                                <div className="relative">
                                    <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                                    <Input
                                        placeholder="Cari pengguna..."
                                        value={userSearch}
                                        onChange={(e) => setUserSearch(e.target.value)}
                                        className="pl-9"
                                    />
                                </div>
                            </div>
                            <div className="max-h-[480px] divide-y divide-border/40 overflow-y-auto">
                                {filteredUsers.map((u) => {
                                    const active = selectedUser?.id === u.id;
                                    return (
                                        <button
                                            key={u.id}
                                            type="button"
                                            onClick={() => setSelectedUserId(u.id)}
                                            className={cn(
                                                'flex w-full flex-col items-start gap-1 px-4 py-3 text-left transition-colors',
                                                active ? 'bg-primary/10' : 'hover:bg-muted/30'
                                            )}
                                        >
                                            <span className="text-sm font-medium text-foreground">
                                                {u.fullName}
                                            </span>
                                            <span className="font-mono text-[11px] text-muted-foreground">
                                                {u.barcodeId} &bull; {u.roleCodes.join(', ') || 'No Role'}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                        </Card>

                        {/* User Overrides Panel */}
                        <Card className="glass-card overflow-hidden p-0 lg:col-span-8">
                            {!selectedUser ? (
                                <div className="flex h-48 items-center justify-center text-xs text-muted-foreground">
                                    Pilih pengguna di sebelah kiri.
                                </div>
                            ) : (
                                <>
                                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/50 px-5 py-4">
                                        <div>
                                            <h3 className="font-heading text-sm font-semibold text-foreground">
                                                Override Menu: {selectedUser.fullName}
                                            </h3>
                                            <p className="text-xs text-muted-foreground">
                                                Prioritas: Override User (Allow/Deny) mengalahkan izin default Role.
                                            </p>
                                        </div>
                                        <div className="flex flex-wrap gap-1">
                                            {selectedUser.roleCodes.map((rc) => (
                                                <Badge key={rc} variant="secondary" className="font-mono text-[10px]">
                                                    {rc}
                                                </Badge>
                                            ))}
                                        </div>
                                    </div>

                                    <div className="divide-y divide-border/40">
                                        {menus.map((menu) => {
                                            const override = userOverrideMap.get(
                                                `${selectedUser.id}:${menu.id}`
                                            );
                                            const roleGrants = selectedUser.roleIds.some((rId) =>
                                                rolePermSet.has(`${rId}:${menu.id}`)
                                            );
                                            const isAdminLocked =
                                                selectedUser.roleCodes.includes('ADMIN') &&
                                                menu.key.startsWith('admin.');

                                            const effectiveAllow =
                                                isAdminLocked ||
                                                override === 'ALLOW' ||
                                                (override !== 'DENY' && roleGrants);

                                            return (
                                                <div
                                                    key={menu.id}
                                                    className="flex flex-col gap-3 px-5 py-3 sm:flex-row sm:items-center sm:justify-between"
                                                >
                                                    <div>
                                                        <div className="flex items-center gap-2">
                                                            <span className="text-sm font-medium text-foreground">
                                                                {menu.label}
                                                            </span>
                                                            <Badge
                                                                variant={effectiveAllow ? 'default' : 'outline'}
                                                                className="font-mono text-[10px]"
                                                            >
                                                                {effectiveAllow ? 'AKTIF' : 'DIBLOKIR'}
                                                            </Badge>
                                                        </div>
                                                        <p className="font-mono text-[11px] text-muted-foreground">
                                                            {menu.key} &bull; Role default:{' '}
                                                            {roleGrants ? 'Allow' : 'Deny'}
                                                        </p>
                                                    </div>

                                                    <div className="inline-flex w-fit items-center rounded-full border border-border/60 bg-muted/40 p-1">
                                                        {(['INHERIT', 'ALLOW', 'DENY'] as const).map((mode) => {
                                                            const selected =
                                                                mode === 'INHERIT'
                                                                    ? !override
                                                                    : override === mode;
                                                            return (
                                                                <button
                                                                    key={mode}
                                                                    type="button"
                                                                    disabled={
                                                                        isPending ||
                                                                        (isAdminLocked && mode === 'DENY')
                                                                    }
                                                                    onClick={() =>
                                                                        handleSetUserOverride(
                                                                            selectedUser,
                                                                            menu,
                                                                            mode
                                                                        )
                                                                    }
                                                                    className={cn(
                                                                        'rounded-full px-3 py-1 text-[11px] font-medium transition-all',
                                                                        selected
                                                                            ? mode === 'ALLOW'
                                                                                ? 'bg-emerald-600 text-white shadow-xs'
                                                                                : mode === 'DENY'
                                                                                  ? 'bg-rose-600 text-white shadow-xs'
                                                                                  : 'bg-card text-foreground shadow-xs font-semibold'
                                                                            : 'text-muted-foreground hover:text-foreground'
                                                                    )}
                                                                >
                                                                    {mode === 'INHERIT'
                                                                        ? 'Ikuti Role'
                                                                        : mode === 'ALLOW'
                                                                          ? 'Izinkan'
                                                                          : 'Tolak'}
                                                                </button>
                                                            );
                                                        })}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </>
                            )}
                        </Card>
                    </div>
                </TabsContent>
            </Tabs>

            {/* Edit Menu Dialog */}
            <Dialog open={Boolean(editTarget)} onOpenChange={(o) => !o && setEditTarget(null)}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Edit Menu ({editTarget?.key})</DialogTitle>
                        <DialogDescription>
                            Perbarui label, URL, grup, urutan, atau status aktif menu.
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleUpdateMenu} className="grid gap-4 py-2">
                        <div className="grid gap-1.5">
                            <Label htmlFor="edit-menu-label">Label</Label>
                            <Input
                                id="edit-menu-label"
                                value={editLabel}
                                onChange={(e) => setEditLabel(e.target.value)}
                                required
                            />
                        </div>
                        <div className="grid gap-1.5">
                            <Label htmlFor="edit-menu-href">URL / Href</Label>
                            <Input
                                id="edit-menu-href"
                                value={editHref}
                                onChange={(e) => setEditHref(e.target.value)}
                                required
                            />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <div className="grid gap-1.5">
                                <Label>Grup</Label>
                                <Select
                                    value={editGroup}
                                    onValueChange={(v) =>
                                        setEditGroup(
                                            (v as 'main' | 'classes' | 'finance' | 'admin') ?? 'main'
                                        )
                                    }
                                >
                                    <SelectTrigger>
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="main">Utama</SelectItem>
                                        <SelectItem value="classes">Kelas &amp; Presensi</SelectItem>
                                        <SelectItem value="finance">Keuangan</SelectItem>
                                        <SelectItem value="admin">Admin Console</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="grid gap-1.5">
                                <Label htmlFor="edit-menu-order">Urutan</Label>
                                <Input
                                    id="edit-menu-order"
                                    type="number"
                                    value={editOrder}
                                    onChange={(e) => setEditOrder(e.target.value)}
                                />
                            </div>
                        </div>
                        <label className="flex items-center gap-2 text-xs text-foreground">
                            <input
                                type="checkbox"
                                checked={editActive}
                                onChange={(e) => setEditActive(e.target.checked)}
                                className="size-4 accent-primary"
                            />
                            Menu Aktif
                        </label>
                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setEditTarget(null)}>
                                Batal
                            </Button>
                            <Button type="submit" disabled={isPending}>
                                Simpan Perubahan
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Delete Menu Dialog */}
            <Dialog open={Boolean(deleteTarget)} onOpenChange={(o) => !o && setDeleteTarget(null)}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Hapus Menu {deleteTarget?.label}?</DialogTitle>
                        <DialogDescription>
                            Menu &quot;{deleteTarget?.key}&quot; beserta seluruh aturan izin role dan override
                            usernya akan dihapus permanen.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button type="button" variant="outline" onClick={() => setDeleteTarget(null)}>
                            Batal
                        </Button>
                        <Button variant="destructive" onClick={handleDeleteMenu} disabled={isPending}>
                            Ya, Hapus Menu
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
