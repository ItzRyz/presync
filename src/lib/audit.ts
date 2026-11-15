import { db } from '@/lib/db/client';
import { auditLogs } from '@/lib/db/schema';

export type AuditModule =
    | 'AUTH'
    | 'PROFILE'
    | 'FINANCE'
    | 'ATTENDANCE'
    | 'CLASSES'
    | 'USERS'
    | 'DIVISIONS'
    | 'BATCHES'
    | 'RBAC'
    | 'PERMISSIONS';

export type AuditAction =
    | 'CREATE'
    | 'UPDATE'
    | 'DELETE'
    | 'IMPORT'
    | 'EXPORT'
    | 'LOGIN'
    | 'REGISTER'
    | 'RESET_PASSWORD'
    | 'PASSWORD_CHANGE'
    | 'ASSIGN'
    | 'REVOKE'
    | 'CHECK_IN';

export interface AuditActor {
    id?: string | null;
    name?: string | null;
    email?: string | null;
}

export interface RecordAuditLogInput {
    actor?: AuditActor | null;
    module: AuditModule | string;
    action: AuditAction | string;
    entityType: string;
    entityId?: string | number | null;
    summary: string;
    beforeData?: Record<string, unknown> | null;
    afterData?: Record<string, unknown> | null;
    metadata?: Record<string, unknown> | null;
}

const SENSITIVE_KEYS = new Set([
    'password',
    'passwordHash',
    'password_hash',
    'currentPassword',
    'newPassword',
    'confirmPassword',
]);

function sanitizePayload(
    data?: Record<string, unknown> | null
): Record<string, unknown> | null {
    if (!data || typeof data !== 'object') return null;

    const clean: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(data)) {
        if (SENSITIVE_KEYS.has(key)) {
            clean[key] = '[REDACTED]';
        } else if (value instanceof Date) {
            clean[key] = value.toISOString();
        } else if (value !== undefined) {
            clean[key] = value;
        }
    }
    return clean;
}

export async function recordAuditLog(input: RecordAuditLogInput): Promise<void> {
    try {
        await db.insert(auditLogs).values({
            actorId: input.actor?.id ?? null,
            actorName: input.actor?.name ?? null,
            actorEmail: input.actor?.email ?? null,
            module: input.module,
            action: input.action,
            entityType: input.entityType,
            entityId: input.entityId != null ? String(input.entityId) : null,
            summary: input.summary,
            beforeData: sanitizePayload(input.beforeData),
            afterData: sanitizePayload(input.afterData),
            metadata: sanitizePayload(input.metadata),
        });
    } catch (error) {
        console.error('[AuditLog] Failed to record audit log:', error);
    }
}

