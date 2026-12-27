import { Hono } from 'hono';
import {
    recordManualAttendanceSchema,
    scanAttendanceSchema,
    updateAttendanceStatusSchema,
} from '@/lib/validation/attendance.schema';
import {
    createClassSchema,
    createSessionSchema,
    setSessionOpenSchema,
    toggleClassActiveSchema,
    updateClassSchema,
} from '@/lib/validation/class.schema';
import * as attendance from '@/server/services/attendance';
import * as classes from '@/server/services/classes';
import * as operations from '@/server/services/operations';
import { cloneClassToActiveSemester } from '@/server/services/semesters';
import { allow, idParam, validate, type ApiEnv } from './context';

const managers = () => allow('ADMIN', 'CLASS_MANAGER');

export const classRoutes = new Hono<ApiEnv>()
    .post('/', managers(), validate('json', createClassSchema), async (c) =>
        c.json(await classes.createClass(c.var.user, c.req.valid('json')))
    )
    .patch('/:id', managers(), idParam, validate('json', updateClassSchema), async (c) =>
        c.json(await classes.updateClass(c.var.user, c.req.valid('param').id, c.req.valid('json')))
    )
    .delete('/:id', allow('ADMIN'), idParam, async (c) =>
        c.json(await operations.deleteClassAdmin(c.var.user, c.req.valid('param').id))
    )
    .patch('/:id/active', managers(), idParam, validate('json', toggleClassActiveSchema), async (c) =>
        c.json(
            await classes.toggleClassActive(
                c.var.user,
                c.req.valid('param').id,
                c.req.valid('json').isActive
            )
        )
    )
    .post('/:id/clone', managers(), idParam, async (c) =>
        c.json(await cloneClassToActiveSemester(c.var.user, c.req.valid('param').id))
    )
    .get('/:id/recap', managers(), idParam, async (c) =>
        c.json(await attendance.getClassRecap(c.req.valid('param').id))
    );

export const sessionRoutes = new Hono<ApiEnv>()
    .post('/', managers(), validate('json', createSessionSchema), async (c) =>
        c.json(await classes.createSession(c.var.user, c.req.valid('json')))
    )
    .patch('/:id', managers(), idParam, validate('json', setSessionOpenSchema), async (c) =>
        c.json(
            await classes.setSessionOpen(
                c.var.user,
                c.req.valid('param').id,
                c.req.valid('json').isOpen
            )
        )
    )
    .delete('/:id', allow('ADMIN'), idParam, async (c) =>
        c.json(await operations.deleteSessionAdmin(c.var.user, c.req.valid('param').id))
    );

export const attendanceRoutes = new Hono<ApiEnv>()
    .post('/', managers(), validate('json', recordManualAttendanceSchema), async (c) =>
        c.json(await attendance.recordManualAttendance(c.var.user, c.req.valid('json')))
    )
    .get('/roster', managers(), async (c) => c.json(await attendance.getScanRoster()))
    .post('/scan', managers(), validate('json', scanAttendanceSchema), async (c) =>
        c.json(await attendance.scanAttendance(c.var.user, c.req.valid('json')))
    )
    .patch('/:id', managers(), idParam, validate('json', updateAttendanceStatusSchema), async (c) =>
        c.json(
            await attendance.updateAttendanceStatus(
                c.var.user,
                c.req.valid('param').id,
                c.req.valid('json').status
            )
        )
    )
    .post('/:id/cancel', managers(), idParam, async (c) =>
        c.json(await attendance.cancelOwnScan(c.var.user, c.req.valid('param').id))
    )
    .delete('/:id', allow('ADMIN'), idParam, async (c) =>
        c.json(await operations.deleteAttendanceAdmin(c.var.user, c.req.valid('param').id))
    );
