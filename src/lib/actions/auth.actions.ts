'use server';

import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { isAPIError } from 'better-auth/api';
import { auth } from '@/lib/auth';
import {
    clearLoginAttempts,
    LOGIN_WINDOW_MINUTES,
    registerLoginAttempt,
} from '@/lib/login-throttle';
import { recordAuditLog } from '@/lib/audit';
import {
    loginSchema,
    type LoginInput,
} from '@/lib/validation/auth.schema';

export type ActionResponse = {
    success: boolean;
    message: string;
};

export async function loginAction(input: LoginInput): Promise<ActionResponse> {
    const parsed = loginSchema.safeParse(input);
    if (!parsed.success) {
        return { success: false, message: parsed.error.issues[0].message };
    }

    const email = parsed.data.email.toLowerCase();
    if (!(await registerLoginAttempt(email))) {
        return {
            success: false,
            message: `Terlalu banyak percobaan. Coba lagi dalam ${LOGIN_WINDOW_MINUTES} menit.`,
        };
    }

    let user;
    try {
        ({ user } = await auth.api.signInEmail({
            body: {
                email,
                password: parsed.data.password,
                rememberMe: parsed.data.rememberMe ?? true,
            },
            headers: await headers(),
        }));
    } catch (error) {
        if (!isAPIError(error)) throw error;
        return {
            success: false,
            message:
                error.status === 'FORBIDDEN'
                    ? 'Akun ini dinonaktifkan. Hubungi pengurus ISC.'
                    : 'Email atau password salah.',
        };
    }
    await clearLoginAttempts(email);

    await recordAuditLog({
        actor: { id: user.id, name: user.name, email },
        module: 'AUTH',
        action: 'LOGIN',
        entityType: 'user',
        entityId: user.id,
        summary: `Login berhasil (${email})`,
    });

    revalidatePath('/', 'layout');
    redirect('/dashboard');
}

export async function logoutAction(): Promise<void> {
    await auth.api.signOut({ headers: await headers() });
    revalidatePath('/', 'layout');
    redirect('/login');
}
