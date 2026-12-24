'use server';

import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getSupabaseCookieOptions, REMEMBER_ME_COOKIE } from '@/lib/supabase/session-cookies';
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

    const rememberMe = parsed.data.rememberMe ?? true;
    const cookieStore = await cookies();
    cookieStore.set(REMEMBER_ME_COOKIE, rememberMe ? 'persistent' : 'session', {
        ...getSupabaseCookieOptions(),
        httpOnly: true,
        ...(rememberMe ? { maxAge: 60 * 60 * 24 * 30 } : {}),
    });

    const supabase = await createClient({ rememberMe });
    const { data: authData, error } = await supabase.auth.signInWithPassword({
        email: parsed.data.email,
        password: parsed.data.password,
    });

    if (error) {
        return { success: false, message: 'Email atau password salah.' };
    }

    await recordAuditLog({
        actor: {
            id: authData.user?.id,
            name: (authData.user?.user_metadata?.full_name as string | undefined) ?? parsed.data.email,
            email: parsed.data.email,
        },
        module: 'AUTH',
        action: 'LOGIN',
        entityType: 'user',
        entityId: authData.user?.id,
        summary: `Login berhasil (${parsed.data.email})`,
    });

    revalidatePath('/', 'layout');
    redirect('/dashboard');
}

export async function logoutAction(): Promise<void> {
    const supabase = await createClient();
    await supabase.auth.signOut();
    const cookieStore = await cookies();
    cookieStore.delete(REMEMBER_ME_COOKIE);
    revalidatePath('/', 'layout');
    redirect('/login');
}
