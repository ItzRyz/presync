'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { registerSchema, type RegisterInput } from '@/lib/validation/auth.schema';
import { registerAction } from '@/lib/actions/auth.actions';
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

const DIVISION_ITEMS = [
    { value: 'WEB_DEV', label: 'Web Development (Kode 01)' },
    { value: 'UI_UX', label: 'UI/UX (Kode 02)' },
    { value: 'ML', label: 'Machine Learning (Kode 03)' },
] as const;

export default function RegisterPage() {
    const [isPending, setIsPending] = useState(false);

    const form = useForm<RegisterInput>({
        resolver: zodResolver(registerSchema),
        defaultValues: {
            fullName: '',
            email: '',
            password: '',
            divisionCode: 'WEB_DEV',
        },
    });

    async function onSubmit(values: RegisterInput) {
        setIsPending(true);
        const res = await registerAction(values);
        if (res && !res.success) {
            toast.error(res.message);
            setIsPending(false);
        }
    }

    return (
        <Card className="w-full max-w-md shadow-xs">
            <CardHeader>
                <CardTitle className="text-lg">Registrasi Anggota ISC</CardTitle>
                <CardDescription>
                    Pilih divisi belajar Anda untuk menerbitkan Kode Anggota (QR & Code 128) secara otomatis.
                </CardDescription>
            </CardHeader>
            <CardContent>
                <Form {...form}>
                    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                        <FormField
                            control={form.control}
                            name="fullName"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Nama Lengkap</FormLabel>
                                    <FormControl>
                                        <Input
                                            autoComplete="name"
                                            placeholder="Masukkan nama lengkap Anda"
                                            {...field}
                                        />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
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
                            name="divisionCode"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Divisi</FormLabel>
                                    <Select
                                        value={field.value}
                                        onValueChange={(val) =>
                                            field.onChange(val as RegisterInput['divisionCode'])
                                        }
                                        items={DIVISION_ITEMS}
                                    >
                                        <SelectTrigger className="w-full">
                                            <SelectValue placeholder="Pilih divisi" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {DIVISION_ITEMS.map((item) => (
                                                <SelectItem key={item.value} value={item.value}>
                                                    {item.label}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        <FormField
                            control={form.control}
                            name="password"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Password</FormLabel>
                                    <FormControl>
                                        <PasswordInput
                                            autoComplete="new-password"
                                            placeholder="Minimal 6 karakter"
                                            {...field}
                                        />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        <Button type="submit" size="lg" className="w-full" disabled={isPending}>
                            {isPending ? 'Menerbitkan kartu anggota...' : 'Buat Akun & Kartu Anggota'}
                        </Button>
                        <div className="border-t border-border pt-3 text-center text-xs text-muted-foreground">
                            Sudah terdaftar?{' '}
                            <Link href="/login" className="font-medium text-foreground hover:underline">
                                Masuk ke akun
                            </Link>
                        </div>
                    </form>
                </Form>
            </CardContent>
        </Card>
    );
}
