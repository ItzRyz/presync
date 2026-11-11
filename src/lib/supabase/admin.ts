import { env } from '@/env';
import { createClient } from '@supabase/supabase-js';

export function createAdminClient() {
    if (!env.SUPABASE_SERVICE_ROLE_KEY) {
        throw new Error(
            'SUPABASE_SERVICE_ROLE_KEY wajib diisi di .env.local (Supabase Dashboard -> Settings -> API -> service_role).'
        );
    }

    return createClient(
        env.NEXT_PUBLIC_SUPABASE_URL,
        env.SUPABASE_SERVICE_ROLE_KEY,
        {
            auth: {
                autoRefreshToken: false,
                persistSession: false,
            },
        }
    );
}
