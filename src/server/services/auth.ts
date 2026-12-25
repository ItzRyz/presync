import { isAPIError } from 'better-auth/api';
import { recordAuditLog } from '@/lib/audit';
import { auth } from '@/lib/auth';
import {
    clearLoginAttempts,
    LOGIN_WINDOW_MINUTES,
    registerLoginAttempt,
} from '@/lib/login-throttle';
import type { LoginInput } from '@/lib/validation/auth.schema';
import type { ActionResponse } from './types';

export async function login(
    input: LoginInput,
    requestHeaders: Headers
): Promise<{ result: ActionResponse; headers?: Headers }> {
    const email = input.email.toLowerCase();
    if (!(await registerLoginAttempt(email))) {
        const message = `Terlalu banyak percobaan. Coba lagi dalam ${LOGIN_WINDOW_MINUTES} menit.`;
        return { result: { success: false, message } };
    }

    let signIn;
    try {
        signIn = await auth.api.signInEmail({
            body: { email, password: input.password, rememberMe: input.rememberMe ?? true },
            headers: requestHeaders,
            returnHeaders: true,
        });
    } catch (error) {
        if (!isAPIError(error)) throw error;
        const message =
            error.status === 'FORBIDDEN'
                ? 'Akun ini dinonaktifkan. Hubungi pengurus ISC.'
                : 'Email atau password salah.';
        return { result: { success: false, message } };
    }
    await clearLoginAttempts(email);

    const { user } = signIn.response;
    await recordAuditLog({
        actor: { id: user.id, name: user.name, email },
        module: 'AUTH',
        action: 'LOGIN',
        entityType: 'user',
        entityId: user.id,
        summary: `Login berhasil (${email})`,
    });
    return { result: { success: true, message: 'Berhasil masuk.' }, headers: signIn.headers };
}
