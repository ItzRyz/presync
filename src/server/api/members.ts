import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { HTTPException } from 'hono/http-exception';
import { z } from 'zod';
import { hasAnyRole } from '@/lib/rbac';
import { findMemberPhoto, saveMemberPhoto } from '@/server/services/photos';
import { allow, idParam, validate, type ApiEnv } from './context';

const photoLimit = bodyLimit({
    maxSize: 200 * 1024,
    onError: () => {
        throw new HTTPException(413, { message: 'Ukuran foto terlalu besar.' });
    },
});

export const memberRoutes = new Hono<ApiEnv>()
    .get('/:id/photo', idParam, async (c) => {
        const { id } = c.req.valid('param');
        const { user } = c.var;
        if (user.id !== id && !hasAnyRole(user.roles, ['ADMIN', 'CLASS_MANAGER'])) {
            throw new HTTPException(403, { message: 'Foto ini hanya untuk pemilik dan pengurus.' });
        }
        const data = await findMemberPhoto(id);
        if (!data) throw new HTTPException(404, { message: 'Belum ada foto.' });
        return c.body(new Uint8Array(data), 200, {
            'content-type': 'image/jpeg',
            // Alamatnya memuat versi foto, jadi foto baru selalu punya alamat baru.
            'cache-control': 'private, max-age=604800',
            'x-content-type-options': 'nosniff',
        });
    })
    .put(
        '/:id/photo',
        allow('ADMIN', 'CLASS_MANAGER'),
        idParam,
        photoLimit,
        validate('form', z.object({ file: z.instanceof(File, { message: 'Foto wajib dipilih.' }) })),
        async (c) =>
            c.json(
                await saveMemberPhoto(c.var.user, c.req.valid('param').id, c.req.valid('form').file)
            )
    );
