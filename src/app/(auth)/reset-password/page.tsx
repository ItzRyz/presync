'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { resetPasswordSchema, type ResetPasswordInput } from '@/lib/validation/auth.schema';
import { resetPasswordDirectAction } from '@/lib/actions/auth.actions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
    Form,
    FormControl,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
} from '@/components/ui/form';

export default function ResetPasswordPage() {
    const router = useRouter();
    const [isPending, setIsPending] = useState(false);

    const form = useForm<ResetPasswordInput>({
        resolver: zodResolver(resetPasswordSchema),
        defaultValues: {
            email: '',
            barcodeId: '',
            newPassword: '',
            confirmPassword: '',
        },
    });

    async function onSubmit(values: ResetPasswordInput) {
        setIsPending(true);
        const res = await resetPasswordDirectAction(values);
        setIsPending(false);
        if (res.success) {
            toast.success(res.message);
            router.push('/login');
        } else {
            toast.error(res.message);
        }
    }

    return (
        <Card className="w-full max-w-md shadow-xs">
            <CardHeader>
                <CardTitle className="text-lg">Reset Password Anggota</CardTitle>
                <CardDescription>
                    Verifikasi identitas menggunakan kombinasi Email dan Kode Anggota (Barcode ID) Anda.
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
                                    <FormLabel>Email Terdaftar</FormLabel>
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
                            name="barcodeId"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Kode Anggota (Barcode ID)</FormLabel>
                                    <FormControl>
                                        <Input
                                            placeholder="ISC2601009"
                                            className="font-mono uppercase"
                                            {...field}
                                            onChange={(e) =>
                                                field.onChange(e.target.value.toUpperCase())
                                            }
                                        />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        <FormField
                            control={form.control}
                            name="newPassword"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Password Baru</FormLabel>
                                    <FormControl>
                                        <Input
                                            type="password"
                                            autoComplete="new-password"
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
                            name="confirmPassword"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Konfirmasi Password Baru</FormLabel>
                                    <FormControl>
                                        <Input
                                            type="password"
                                            autoComplete="new-password"
                                            placeholder="Ulangi password baru"
                                            {...field}
                                        />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        <Button type="submit" size="lg" className="w-full" disabled={isPending}>
                            {isPending ? 'Memperbarui password...' : 'Simpan Password Baru'}
                        </Button>
                        <div className="border-t border-border pt-3 text-center text-xs text-muted-foreground">
                            <Link href="/login" className="font-medium text-foreground hover:underline">
                                Kembali ke halaman masuk
                            </Link>
                        </div>
                    </form>
                </Form>
            </CardContent>
        </Card>
    );
}
