'use client';

import { useState } from 'react';
import Link from 'next/link';
import { AlertCircle } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { loginSchema, type LoginInput } from '@/lib/validation/auth.schema';
import { api, openFresh, send } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PasswordInput } from '@/components/ui/password-input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
    Form,
    FormControl,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
} from '@/components/ui/form';

export function LoginForm({ canResetByEmail }: { canResetByEmail: boolean }) {
    const [isPending, setIsPending] = useState(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);

    const form = useForm<LoginInput>({
        resolver: zodResolver(loginSchema),
        defaultValues: { email: '', password: '', rememberMe: true },
    });

    async function onSubmit(values: LoginInput) {
        setIsPending(true);
        setErrorMessage(null);
        const res = await send(api.auth.login.$post({ json: values }));
        if (res.success) {
            openFresh('/dashboard');
        } else {
            setErrorMessage(res.message);
            toast.error(res.message);
            setIsPending(false);
        }
    }

    return (
        <Card className="w-full max-w-md shadow-xs">
            <CardHeader>
                <CardTitle className="text-lg">Masuk ke Akun ISC</CardTitle>
                <CardDescription>
                    Gunakan email terdaftar untuk mengakses kartu anggota, jadwal kelas, dan buku besar kas.
                </CardDescription>
            </CardHeader>
            <CardContent>
                <Form {...form}>
                    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                        <FormField
                            control={form.control}
                            name="email"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Email</FormLabel>
                                    <FormControl>
                                        <Input
                                            type="email"
                                            autoComplete="email"
                                            placeholder="nama@email.com"
                                            {...field}
                                        />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        <FormField
                            control={form.control}
                            name="password"
                            render={({ field }) => (
                                <FormItem>
                                    <div className="flex items-center justify-between">
                                        <FormLabel>Password</FormLabel>
                                        {canResetByEmail ? (
                                            <Link
                                                href="/forgot-password"
                                                className="text-xs text-muted-foreground hover:text-foreground"
                                            >
                                                Lupa password?
                                            </Link>
                                        ) : (
                                            <span className="text-xs text-muted-foreground">
                                                Lupa password? Hubungi pengurus ISC.
                                            </span>
                                        )}
                                    </div>
                                    <FormControl>
                                        <PasswordInput
                                            autoComplete="current-password"
                                            placeholder="Minimal 6 karakter"
                                            {...field}
                                        />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        <FormField
                            control={form.control}
                            name="rememberMe"
                            render={({ field }) => (
                                <FormItem className="flex flex-row items-center gap-2 space-y-0">
                                    <FormControl>
                                        <input
                                            type="checkbox"
                                            checked={field.value ?? true}
                                            onChange={(e) => field.onChange(e.target.checked)}
                                            className="h-4 w-4 rounded border-border accent-primary"
                                        />
                                    </FormControl>
                                    <FormLabel className="cursor-pointer text-xs font-normal text-muted-foreground">
                                        Ingat saya (simpan sesi di perangkat ini)
                                    </FormLabel>
                                </FormItem>
                            )}
                        />
                        {errorMessage && (
                            <div
                                role="alert"
                                className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
                            >
                                <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                                <span>{errorMessage}</span>
                            </div>
                        )}
                        <Button type="submit" size="lg" className="w-full" disabled={isPending}>
                            {isPending ? 'Memverifikasi sesi...' : 'Masuk ke Dashboard'}
                        </Button>
                        <p className="border-t border-border pt-3 text-center text-xs text-muted-foreground">
                            Belum punya akun? Minta pengurus ISC membuatkannya.
                        </p>
                    </form>
                </Form>
            </CardContent>
        </Card>
    );
}
