import type { Metadata } from 'next';
import { connection } from 'next/server';
import { SetPasswordForm } from '@/components/auth/set-password-form';

export const instant = false;

// Token ada di alamat halaman ini, jangan ikut terkirim ke situs lain.
export const metadata: Metadata = { referrer: 'no-referrer' };

export default async function ResetPasswordPage({
    searchParams,
}: {
    searchParams: Promise<{ token?: string | string[] }>;
}) {
    await connection();
    const { token } = await searchParams;
    return <SetPasswordForm token={typeof token === 'string' ? token : ''} />;
}
