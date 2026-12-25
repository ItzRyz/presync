'use client';

import { useState } from 'react';
import Link from 'next/link';
import { api, send } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export function ForgotPasswordForm() {
    const [email, setEmail] = useState('');
    const [isPending, setIsPending] = useState(false);
    const [result, setResult] = useState<{ success: boolean; message: string } | null>(null);

    async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setIsPending(true);
        setResult(await send(api.auth['forgot-password'].$post({ json: { email } })));
        setIsPending(false);
    }

    return (
        <Card className="w-full max-w-md shadow-xs">
            <CardHeader>
                <CardTitle className="text-lg">Lupa Password</CardTitle>
                <CardDescription>
                    Masukkan email akun Anda. Kami kirim link untuk membuat password baru, berlaku 1 jam.
                </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4">
                {!result?.success && (
                    <form onSubmit={handleSubmit} className="grid gap-4">
                        <div className="grid gap-1.5">
                            <Label htmlFor="forgot-email">Email</Label>
                            <Input
                                id="forgot-email"
                                type="email"
                                autoComplete="email"
                                required
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                placeholder="nama@email.com"
                            />
                        </div>
                        <Button type="submit" size="lg" disabled={isPending}>
                            {isPending ? 'Mengirim...' : 'Kirim Link'}
                        </Button>
                    </form>
                )}
                {result && (
                    <p
                        role={result.success ? 'status' : 'alert'}
                        className={result.success ? 'text-sm' : 'text-sm text-destructive'}
                    >
                        {result.message}
                        {result.success && ' Periksa juga folder spam.'}
                    </p>
                )}
                <Link href="/login" className="text-center text-xs text-muted-foreground hover:text-foreground">
                    Kembali ke halaman masuk
                </Link>
            </CardContent>
        </Card>
    );
}
