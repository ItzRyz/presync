'use client';

import { useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { api, send } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { PasswordInput } from '@/components/ui/password-input';

export function SetPasswordForm({ token }: { token: string }) {
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [isPending, setIsPending] = useState(false);
    const [isDone, setIsDone] = useState(false);
    const [error, setError] = useState(
        token ? '' : 'Link tidak lengkap. Buka lagi link dari email atau pengurus ISC.'
    );

    async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setIsPending(true);
        setError('');
        const res = await send(
            api.auth['reset-password'].$post({ json: { token, newPassword, confirmPassword } })
        );
        if (res.success) {
            toast.success(res.message);
            setIsDone(true);
        } else {
            setError(res.message);
        }
        setIsPending(false);
    }

    return (
        <Card className="w-full max-w-md shadow-xs">
            <CardHeader>
                <CardTitle className="text-lg">{isDone ? 'Password Tersimpan' : 'Buat Password'}</CardTitle>
                <CardDescription>
                    {isDone
                        ? 'Masuk dengan email dan password baru Anda.'
                        : 'Password ini dipakai untuk masuk ke PreSync. Minimal 6 karakter.'}
                </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4">
                {token && !isDone && (
                    <form onSubmit={handleSubmit} className="grid gap-4">
                        <div className="grid gap-1.5">
                            <Label htmlFor="new-password">Password baru</Label>
                            <PasswordInput
                                id="new-password"
                                autoComplete="new-password"
                                required
                                minLength={6}
                                maxLength={128}
                                value={newPassword}
                                onChange={(e) => setNewPassword(e.target.value)}
                            />
                        </div>
                        <div className="grid gap-1.5">
                            <Label htmlFor="confirm-password">Ulangi password</Label>
                            <PasswordInput
                                id="confirm-password"
                                autoComplete="new-password"
                                required
                                value={confirmPassword}
                                onChange={(e) => setConfirmPassword(e.target.value)}
                            />
                        </div>
                        <Button type="submit" size="lg" disabled={isPending}>
                            {isPending ? 'Menyimpan...' : 'Simpan Password'}
                        </Button>
                    </form>
                )}
                {error && (
                    <p role="alert" className="text-sm text-destructive">
                        {error}
                    </p>
                )}
                <Link href="/login" className="text-center text-xs text-muted-foreground hover:text-foreground">
                    Ke halaman masuk
                </Link>
            </CardContent>
        </Card>
    );
}
