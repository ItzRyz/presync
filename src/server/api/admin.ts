import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { HTTPException } from 'hono/http-exception';
import { z } from 'zod';
import * as schemas from '@/lib/validation/admin.schema';
import * as operations from '@/server/services/operations';
import * as permissions from '@/server/services/permissions';
import * as semesters from '@/server/services/semesters';
import { updateUserRoles } from '@/server/services/user-roles';
import * as users from '@/server/services/users';
import { allow, idParam, validate, type ApiEnv } from './context';

// Vercel membatasi isi permintaan 4,5 MB.
const importLimit = bodyLimit({
    maxSize: 4 * 1024 * 1024,
    onError: () => {
        throw new HTTPException(413, { message: 'Ukuran file maksimal 4 MB.' });
    },
});

const importSchema = z.object({
    file: z
        .instanceof(File, { message: 'File Excel (.xlsx / .xls) wajib diunggah.' })
        .refine((file) => file.size > 0, { message: 'File Excel (.xlsx / .xls) wajib diunggah.' }),
});

const userRoutes = new Hono<ApiEnv>()
    .post('/', validate('json', schemas.createUserAdminSchema), async (c) =>
        c.json(await users.createUserAdmin(c.var.user, c.req.valid('json')))
    )
    .patch('/', validate('json', schemas.updateUserAdminSchema), async (c) =>
        c.json(await users.updateUserAdmin(c.var.user, c.req.valid('json')))
    )
    .post('/import', importLimit, validate('form', importSchema), async (c) =>
        c.json(await users.bulkImportUsers(c.var.user, c.req.valid('form').file))
    )
    .post('/code-exports', validate('json', schemas.codeExportSchema), async (c) =>
        c.json(await users.recordBulkCodeExportAudit(c.var.user, c.req.valid('json')))
    )
    .put('/roles', validate('json', schemas.userRolesSchema), async (c) => {
        const { userId, roleCodes } = c.req.valid('json');
        return c.json(await updateUserRoles(c.var.user, userId, roleCodes));
    })
    .delete('/:id', idParam, async (c) =>
        c.json(await users.deleteUserAdmin(c.var.user, c.req.valid('param').id))
    )
    .patch('/:id/active', idParam, validate('json', z.object({ isActive: z.boolean() })), async (c) =>
        c.json(
            await users.toggleUserActiveStatus(
                c.var.user,
                c.req.valid('param').id,
                c.req.valid('json').isActive
            )
        )
    )
    .post('/:id/password', idParam, validate('json', schemas.adminPasswordSchema), async (c) =>
        c.json(
            await users.adminResetUserPassword(
                c.var.user,
                c.req.valid('param').id,
                c.req.valid('json').newPassword
            )
        )
    );

const roleRoutes = new Hono<ApiEnv>()
    .post('/', validate('json', schemas.createRoleSchema), async (c) =>
        c.json(await users.createRole(c.var.user, c.req.valid('json')))
    )
    .patch('/', validate('json', schemas.updateRoleSchema), async (c) =>
        c.json(await users.updateRole(c.var.user, c.req.valid('json')))
    )
    .delete('/:id', idParam, async (c) =>
        c.json(await users.deleteRole(c.var.user, c.req.valid('param').id))
    );

const divisionRoutes = new Hono<ApiEnv>()
    .post('/', validate('json', schemas.createDivisionSchema), async (c) =>
        c.json(await operations.createDivision(c.var.user, c.req.valid('json')))
    )
    .patch('/', validate('json', schemas.updateDivisionSchema), async (c) =>
        c.json(await operations.updateDivision(c.var.user, c.req.valid('json')))
    )
    .delete('/:id', idParam, async (c) =>
        c.json(await operations.deleteDivision(c.var.user, c.req.valid('param').id))
    );

const batchRoutes = new Hono<ApiEnv>()
    .post('/', validate('json', schemas.createBatchSchema), async (c) =>
        c.json(await operations.createBatch(c.var.user, c.req.valid('json')))
    )
    .patch('/', validate('json', schemas.updateBatchSchema), async (c) =>
        c.json(await operations.updateBatch(c.var.user, c.req.valid('json')))
    )
    .delete('/:id', idParam, async (c) =>
        c.json(await operations.deleteBatch(c.var.user, c.req.valid('param').id))
    );

const semesterRoutes = new Hono<ApiEnv>()
    .post('/', validate('json', schemas.createSemesterSchema), async (c) =>
        c.json(await semesters.createSemester(c.var.user, c.req.valid('json')))
    )
    .patch('/', validate('json', schemas.updateSemesterSchema), async (c) =>
        c.json(await semesters.updateSemester(c.var.user, c.req.valid('json')))
    )
    .post('/:id/activate', idParam, async (c) =>
        c.json(await semesters.activateSemester(c.var.user, c.req.valid('param').id))
    )
    .post('/:id/archive', idParam, async (c) =>
        c.json(await semesters.archiveSemester(c.var.user, c.req.valid('param').id))
    );

const menuRoutes = new Hono<ApiEnv>()
    .post('/', validate('json', schemas.createMenuSchema), async (c) =>
        c.json(await permissions.createAppMenu(c.var.user, c.req.valid('json')))
    )
    .patch('/', validate('json', schemas.updateMenuSchema), async (c) =>
        c.json(await permissions.updateAppMenu(c.var.user, c.req.valid('json')))
    )
    .put('/role-access', validate('json', schemas.roleMenuPermissionSchema), async (c) =>
        c.json(await permissions.toggleRoleMenuPermission(c.var.user, c.req.valid('json')))
    )
    .put('/user-access', validate('json', schemas.userMenuOverrideSchema), async (c) =>
        c.json(await permissions.setUserMenuOverride(c.var.user, c.req.valid('json')))
    )
    .delete('/:id', idParam, async (c) =>
        c.json(await permissions.deleteAppMenu(c.var.user, c.req.valid('param').id))
    );

export const adminRoutes = new Hono<ApiEnv>()
    .use(allow('ADMIN'))
    .route('/users', userRoutes)
    .route('/roles', roleRoutes)
    .route('/divisions', divisionRoutes)
    .route('/batches', batchRoutes)
    .route('/semesters', semesterRoutes)
    .route('/menus', menuRoutes);
