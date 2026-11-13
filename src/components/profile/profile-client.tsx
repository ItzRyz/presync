'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Eye, EyeOff, KeyRound, Lock, Save, ShieldCheck, User } from 'lucide-react';
import { changeOwnPasswordAction, updateOwnProfileAction } from '@/lib/actions/profile.actions';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface ProfileClientProps {
    fullName: string;
    email: string;
    barcodeId: string;
    batch: string;
    divisionName: string | null;
    roles: string[];
}

export function ProfileClient({
    fullName: initialFullName,
    email,
    barcodeId,
    batch,
    divisionName,
    roles,
}: ProfileClientProps) {
    const router = useRouter();
    const [isProfilePending, startProfileTransition] = useTransition();
    const [isPasswordPending, startPasswordTransition] = useTransition();

    // Profile state
    const [fullName, setFullName] = useState(initialFullName);

    // Password state
    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [showCurrent, setShowCurrent] = useState(false);
    const [showNew, setShowNew] = useState(false);
    const [showConfirm, setShowConfirm] = useState(false);

    function handleProfileSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        startProfileTransition(async () => {
            const res = await updateOwnProfileAction({ fullName });
            if (res.success) {
                toast.success(res.message);
                router.refresh();
            } else {
                toast.error(res.message);
            }
        });
    }

    function handlePasswordSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        startPasswordTransition(async () => {
            const res = await changeOwnPasswordAction({
                currentPassword,
                newPassword,
                confirmPassword,
            });
            if (res.success) {
                toast.success(res.message);
                setCurrentPassword('');
                setNewPassword('');
                setConfirmPassword('');
            } else {
                toast.error(res.message);
            }
        });
    }

    return (
        <div className="grid gap-6">
            {/* 1. Informasi Profil */}
            <Card className="glass-card">
                <CardHeader className="pb-3">
                    <div className="flex items-center gap-2">
                        <div className="flex size-8 items-center justify-center rounded-xl bg-primary/10 text-primary">
                            <User className="size-4" />
                        </div>
                        <div>
                            <CardTitle className="text-base font-semibold">
                                Informasi Profil Anggota
                            </CardTitle>
                            <CardDescription className="text-xs">
                                Perbarui nama tampilan Anda. Data identitas organisasi dikelola oleh Admin.
                            </CardDescription>
                        </div>
                    </div>
                </CardHeader>
                <CardContent>
                    <form onSubmit={handleProfileSubmit} className="grid gap-4">
                        <div className="grid gap-1.5">
                            <Label htmlFor="profile-fullname">Nama Lengkap</Label>
                            <Input
                                id="profile-fullname"
                                value={fullName}
                                onChange={(e) => setFullName(e.target.value)}
                                required
                                minLength={3}
                                maxLength={255}
                                className="h-9"
                            />
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="grid gap-1.5">
                                <Label htmlFor="profile-email">Email Akun</Label>
                                <Input
                                    id="profile-email"
                                    value={email}
                                    disabled
                                    className="h-9 bg-muted/50 text-muted-foreground"
                                />
                            </div>
                            <div className="grid gap-1.5">
                                <Label htmlFor="profile-barcode">ID ISC</Label>
                                <Input
                                    id="profile-barcode"
                                    value={barcodeId}
                                    disabled
                                    className="h-9 bg-muted/50 font-mono text-muted-foreground"
                                />
                            </div>
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="grid gap-1.5">
                                <Label htmlFor="profile-batch">Batch</Label>
                                <Input
                                    id="profile-batch"
                                    value={batch}
                                    disabled
                                    className="h-9 bg-muted/50 font-mono text-muted-foreground"
                                />
                            </div>
                            <div className="grid gap-1.5">
                                <Label htmlFor="profile-division">Divisi</Label>
                                <Input
                                    id="profile-division"
                                    value={divisionName ?? 'Tanpa divisi'}
                                    disabled
                                    className="h-9 bg-muted/50 text-muted-foreground"
                                />
                            </div>
                        </div>

                        <div className="grid gap-1.5">
                            <Label>Role Aktif</Label>
                            <div className="flex flex-wrap gap-1.5 pt-0.5">
                                {roles.map((r) => (
                                    <Badge key={r} variant="secondary" className="font-mono text-[11px]">
                                        {r}
                                    </Badge>
                                ))}
                            </div>
                        </div>

                        <div className="flex justify-end pt-2">
                            <Button
                                type="submit"
                                disabled={isProfilePending || fullName.trim() === initialFullName.trim()}
                                className="gap-1.5"
                            >
                                <Save className="size-4" />
                                {isProfilePending ? 'Menyimpan...' : 'Simpan Profil'}
                            </Button>
                        </div>
                    </form>
                </CardContent>
            </Card>

            {/* 2. Ganti Password */}
            <Card className="glass-card">
                <CardHeader className="pb-3">
                    <div className="flex items-center gap-2">
                        <div className="flex size-8 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
                            <KeyRound className="size-4" />
                        </div>
                        <div>
                            <CardTitle className="text-base font-semibold">
                                Keamanan &amp; Ganti Password
                            </CardTitle>
                            <CardDescription className="text-xs">
                                Masukkan password saat ini untuk verifikasi sebelum menyimpan password baru.
                            </CardDescription>
                        </div>
                    </div>
                </CardHeader>
                <CardContent>
                    <form onSubmit={handlePasswordSubmit} className="grid gap-4">
                        <div className="grid gap-1.5">
                            <Label htmlFor="current-password">Password Saat Ini</Label>
                            <div className="relative">
                                <Input
                                    id="current-password"
                                    type={showCurrent ? 'text' : 'password'}
                                    value={currentPassword}
                                    onChange={(e) => setCurrentPassword(e.target.value)}
                                    required
                                    placeholder="Masukkan password saat ini"
                                    className="h-9 pr-9"
                                />
                                <button
                                    type="button"
                                    aria-label="Toggle lihat password saat ini"
                                    onClick={() => setShowCurrent((v) => !v)}
                                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                                >
                                    {showCurrent ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                                </button>
                            </div>
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="grid gap-1.5">
                                <Label htmlFor="new-password">Password Baru</Label>
                                <div className="relative">
                                    <Input
                                        id="new-password"
                                        type={showNew ? 'text' : 'password'}
                                        value={newPassword}
                                        onChange={(e) => setNewPassword(e.target.value)}
                                        required
                                        minLength={6}
                                        placeholder="Minimal 6 karakter"
                                        className="h-9 pr-9"
                                    />
                                    <button
                                        type="button"
                                        aria-label="Toggle lihat password baru"
                                        onClick={() => setShowNew((v) => !v)}
                                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                                    >
                                        {showNew ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                                    </button>
                                </div>
                            </div>

                            <div className="grid gap-1.5">
                                <Label htmlFor="confirm-password">Konfirmasi Password Baru</Label>
                                <div className="relative">
                                    <Input
                                        id="confirm-password"
                                        type={showConfirm ? 'text' : 'password'}
                                        value={confirmPassword}
                                        onChange={(e) => setConfirmPassword(e.target.value)}
                                        required
                                        minLength={6}
                                        placeholder="Ulangi password baru"
                                        className="h-9 pr-9"
                                    />
                                    <button
                                        type="button"
                                        aria-label="Toggle lihat konfirmasi password"
                                        onClick={() => setShowConfirm((v) => !v)}
                                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                                    >
                                        {showConfirm ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                                    </button>
                                </div>
                            </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-2">
                            <p className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
                                <ShieldCheck className="size-3.5 text-emerald-500" />
                                Gunakan kombinasi huruf, angka, dan simbol yang kuat.
                            </p>
                            <Button
                                type="submit"
                                disabled={isPasswordPending}
                                className="gap-1.5 shrink-0"
                            >
                                <Lock className="size-4" />
                                {isPasswordPending ? 'Memperbarui...' : 'Ubah Password'}
                            </Button>
                        </div>
                    </form>
                </CardContent>
            </Card>
        </div>
    );
}
