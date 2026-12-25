import type { AuthUserWithRoles } from '@/lib/rbac';

export type Actor = AuthUserWithRoles;

export type ActionResponse = {
    success: boolean;
    message: string;
};
