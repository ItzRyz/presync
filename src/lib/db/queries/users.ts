import "server-only";

import { eq } from "drizzle-orm";

import { db } from "../client";
import {
    users,
} from "../schema";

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
