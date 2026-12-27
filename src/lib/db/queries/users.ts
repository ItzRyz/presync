import { asc, eq, sql } from "drizzle-orm";

import { db } from "../client";
import {
    authAccounts,
    divisions,
    memberPhotos,
    roles,
    userRoles,
    users,
} from "../schema";

export async function listActiveMembers() {
    return db.query.users.findMany({
        where: eq(users.isActive, true),
        orderBy: asc(users.fullName),
        columns: { id: true, fullName: true, barcodeId: true, email: true },
        with: { division: { columns: { name: true } } },
    });
}

export async function listAllUsersWithRoles() {
    const rows = await db
        .select({
            userId: users.id,
            email: users.email,
            fullName: users.fullName,
            barcodeId: users.barcodeId,
            batch: users.batch,
            isActive: users.isActive,
            createdAt: users.createdAt,
            photoUpdatedAt: memberPhotos.updatedAt,
            hasPassword: sql<boolean>`${authAccounts.password} is not null`,
            divisionId: divisions.id,
            divisionCode: divisions.code,
            divisionName: divisions.name,
            roleId: roles.id,
            roleCode: roles.code,
            roleName: roles.name,
            roleDescription: roles.description,
        })
        .from(users)
        .leftJoin(memberPhotos, eq(memberPhotos.userId, users.id))
        .leftJoin(authAccounts, eq(authAccounts.userId, users.id))
        .leftJoin(divisions, eq(users.divisionId, divisions.id))
        .leftJoin(userRoles, eq(users.id, userRoles.userId))
        .leftJoin(roles, eq(userRoles.roleId, roles.id))
        .orderBy(asc(users.fullName));

    const userMap = new Map<
        string,
        {
            id: string;
            email: string;
            fullName: string;
            barcodeId: string;
            batch: string;
            isActive: boolean;
            createdAt: Date;
            hasPassword: boolean;
            photoVersion: number | null;
            divisionId: string | null;
            division: { id: string; code: string; name: string } | null;
            userRoles: {
                userId: string;
                roleId: string;
                role: { id: string; code: string; name: string; description: string | null };
            }[];
        }
    >();

    for (const r of rows) {
        if (!userMap.has(r.userId)) {
            userMap.set(r.userId, {
                id: r.userId,
                email: r.email,
                fullName: r.fullName,
                barcodeId: r.barcodeId,
                batch: r.batch,
                isActive: r.isActive,
                createdAt: r.createdAt,
                hasPassword: r.hasPassword,
                photoVersion: r.photoUpdatedAt?.getTime() ?? null,
                divisionId: r.divisionId,
                division: r.divisionId
                    ? {
                          id: r.divisionId,
                          code: r.divisionCode!,
                          name: r.divisionName!,
                      }
                    : null,
                userRoles: [],
            });
        }

        if (r.roleId && r.roleCode && r.roleName) {
            const current = userMap.get(r.userId)!;
            if (!current.userRoles.some((ur) => ur.roleId === r.roleId)) {
                current.userRoles.push({
                    userId: r.userId,
                    roleId: r.roleId,
                    role: {
                        id: r.roleId,
                        code: r.roleCode,
                        name: r.roleName,
                        description: r.roleDescription,
                    },
                });
            }
        }
    }

    return Array.from(userMap.values());
}

export async function listAllRoles() {
    return db.select().from(roles).orderBy(asc(roles.name));
}

export async function findUserById(
    userId: string,
) {
    return db.query.users.findFirst({
        where: eq(users.id, userId),
    });
}

export async function findUserWithRelations(
    userId: string,
) {
    return db.query.users.findFirst({
        where: eq(users.id, userId),

        with: {
            division: true,
            userRoles: {
                with: {
                    role: true,
                },
            },
            attendances: true,
            cashPayments: true,
            recordedTransactions: true,
        },
    });
}

export async function findUserByEmail(
    email: string,
) {
    return db.query.users.findFirst({
        where: eq(users.email, email),
    });
}

export async function findUserWithRoles(
    userId: string,
) {
    return db.query.users.findFirst({
        where: eq(users.id, userId),

        with: {
            userRoles: {
                with: {
                    role: true,
                },
            }
        },
    });
}

type NewUser = typeof users.$inferInsert;

export async function createUser(user: NewUser) {
    return db.insert(users).values(user).returning();
}

export async function updateUser(
    userId: string,
    updates: Partial<Omit<NewUser, "id" | "createdAt">>,
) {
    return db.update(users).set(updates).where(eq(users.id, userId)).returning();
}

export async function deleteUser(
    userId: string,
) {
    return db.delete(users).where(eq(users.id, userId)).returning();
}
