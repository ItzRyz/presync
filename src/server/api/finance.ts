import { Hono } from 'hono';
import {
    recordBatchDuesSchema,
    recordCashTransactionSchema,
    setDuesChargesSchema,
} from '@/lib/validation/finance.schema';
import { recordBatchDues, recordCashTransaction, setDuesCharges } from '@/server/services/finance';
import { deleteCashTransactionAdmin } from '@/server/services/operations';
import { allow, idParam, validate, type ApiEnv } from './context';

export const financeRoutes = new Hono<ApiEnv>()
    .post(
        '/transactions',
        allow('ADMIN', 'TREASURER'),
        validate('json', recordCashTransactionSchema),
        async (c) => c.json(await recordCashTransaction(c.var.user, c.req.valid('json')))
    )
    .delete('/transactions/:id', allow('ADMIN'), idParam, async (c) =>
        c.json(await deleteCashTransactionAdmin(c.var.user, c.req.valid('param').id))
    )
    .post('/dues', allow('ADMIN', 'TREASURER'), validate('json', recordBatchDuesSchema), async (c) =>
        c.json(await recordBatchDues(c.var.user, c.req.valid('json')))
    )
    .put(
        '/dues/charges',
        allow('ADMIN', 'TREASURER'),
        validate('json', setDuesChargesSchema),
        async (c) => c.json(await setDuesCharges(c.var.user, c.req.valid('json')))
    );
