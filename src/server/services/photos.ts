import { eq } from 'drizzle-orm';
import { recordAuditLog } from '@/lib/audit';
import { db } from '@/lib/db';
import { memberPhotos, users } from '@/lib/db/schema';
import type { ActionResponse, Actor } from './types';

/** Foto selalu JPEG kecil hasil olahan browser, lihat lib/photo.ts. */
export async function saveMemberPhoto(
    actor: Actor,
    userId: string,
    file: File
): Promise<ActionResponse & { photoVersion?: number }> {
    const data = Buffer.from(await file.arrayBuffer());
    const isJpeg = data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff;
    if (!isJpeg) return { success: false, message: 'Foto harus berformat JPEG.' };

    const [member] = await db
        .select({ fullName: users.fullName })
        .from(users)
        .where(eq(users.id, userId));
    if (!member) return { success: false, message: 'Anggota tidak ditemukan.' };

    const updatedAt = new Date();
    await db
        .insert(memberPhotos)
        .values({ userId, data, updatedAt })
        .onConflictDoUpdate({ target: memberPhotos.userId, set: { data, updatedAt } });

    await recordAuditLog({
        actor: { id: actor.id, name: actor.fullName, email: actor.email },
        module: 'USERS',
        action: 'UPDATE',
        entityType: 'member_photo',
        entityId: userId,
        summary: `Memasang foto ${member.fullName}`,
    });
    return {
        success: true,
        message: `Foto ${member.fullName} tersimpan.`,
        photoVersion: updatedAt.getTime(),
    };
}

export async function findMemberPhoto(userId: string) {
    const [photo] = await db
        .select({ data: memberPhotos.data })
        .from(memberPhotos)
        .where(eq(memberPhotos.userId, userId));
    return photo?.data;
}

/** Penanda versi foto untuk alamat gambar, atau null jika belum ada foto. */
export async function findPhotoVersion(userId: string): Promise<number | null> {
    const [photo] = await db
        .select({ updatedAt: memberPhotos.updatedAt })
        .from(memberPhotos)
        .where(eq(memberPhotos.userId, userId));
    return photo?.updatedAt.getTime() ?? null;
}
