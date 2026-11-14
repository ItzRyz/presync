import { config as loadDotenv } from "dotenv";
import { z } from "zod";
import {
    clientEnvironmentSchema,
    httpsUrlSchema,
    postgresConnectionUrlSchema,
} from "@/lib/validation/environment.schema";
import { getPostgresTlsQueryParameters } from "@/lib/db/connection";

// Pastikan .env.local terbaca saat dijalankan di luar Next.js (mis. drizzle-kit / CLI).
if (typeof window === "undefined") {
    loadDotenv({ path: [".env.local", ".env"], quiet: true });
}

/** Mengubah string kosong "" pada variabel .env opsional menjadi undefined. */
const emptyToUndefined = (val: unknown) =>
    typeof val === "string" && val.trim() === "" ? undefined : val;

const serverSchema = z.object({
    NODE_ENV: z
        .enum(["development", "test", "production"])
        .default("development"),

    DATABASE_URL: postgresConnectionUrlSchema,

    DATABASE_SSL_CA: z.preprocess(
        emptyToUndefined,
        z
            .string()
            .trim()
            .min(1)
            .transform((value) => value.replace(/\\n/g, "\n"))
            .optional()
    ),

    DIRECT_URL: z.preprocess(emptyToUndefined, postgresConnectionUrlSchema.optional()),

    DATABASE_POOL_MAX: z.preprocess(
        emptyToUndefined,
        z.coerce.number().int().min(1).max(50).default(10)
    ),

    SUPABASE_SERVICE_ROLE_KEY: z
        .string({
            message:
                "SUPABASE_SERVICE_ROLE_KEY wajib diisi di .env.local (Supabase Dashboard -> Settings -> API -> service_role)",
        })
        .trim()
        .min(
            1,
            "SUPABASE_SERVICE_ROLE_KEY wajib diisi di .env.local (Supabase Dashboard -> Settings -> API -> service_role)"
        ),

    CRON_SECRET: z.preprocess(
        emptyToUndefined,
        z.string().min(32, "CRON_SECRET must be at least 32 characters").optional()
    ),

    UPSTASH_REDIS_REST_URL: z.preprocess(emptyToUndefined, httpsUrlSchema.optional()),
    UPSTASH_REDIS_REST_TOKEN: z.preprocess(emptyToUndefined, z.string().min(1).optional()),
}).superRefine((values, context) => {
    if (values.NODE_ENV !== "production") {
        return;
    }

    const tlsQueryParameters = getPostgresTlsQueryParameters(values.DATABASE_URL);
    if (tlsQueryParameters.length > 0) {
        context.addIssue({
            code: "custom",
            path: ["DATABASE_URL"],
            message: `Remove PostgreSQL TLS query options (${tlsQueryParameters.join(", ")}) from DATABASE_URL in production; TLS is configured and verified by the application.`,
        });
    }
});

const serverEnv = serverSchema.safeParse({
    NODE_ENV: process.env.NODE_ENV,

    DATABASE_URL: process.env.DATABASE_URL,
    DATABASE_SSL_CA: process.env.DATABASE_SSL_CA,
    DIRECT_URL: process.env.DIRECT_URL,
    DATABASE_POOL_MAX: process.env.DATABASE_POOL_MAX,

    SUPABASE_SERVICE_ROLE_KEY:
        process.env.SUPABASE_SERVICE_ROLE_KEY,

    CRON_SECRET:
        process.env.CRON_SECRET,

    UPSTASH_REDIS_REST_URL:
        process.env.UPSTASH_REDIS_REST_URL,

    UPSTASH_REDIS_REST_TOKEN:
        process.env.UPSTASH_REDIS_REST_TOKEN,
});

const clientEnv = clientEnvironmentSchema.safeParse({
    NODE_ENV: process.env.NODE_ENV,
    NEXT_PUBLIC_APP_URL:
        process.env.NEXT_PUBLIC_APP_URL,

    NEXT_PUBLIC_SUPABASE_URL:
        process.env.NEXT_PUBLIC_SUPABASE_URL,

    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,

    NEXT_PUBLIC_COOKIE_DOMAIN:
        emptyToUndefined(process.env.NEXT_PUBLIC_COOKIE_DOMAIN),
});

if (!serverEnv.success) {
    const detailedErrors = serverEnv.error.issues
        .map((issue) => `- ${issue.path.join(".") || "env"}: ${issue.message}`)
        .join("\n");

    console.error(
        "Invalid server environment variables:\n" + detailedErrors,
        z.treeifyError(serverEnv.error),
    );

    throw new Error(
        `Invalid server environment variables:\n${detailedErrors}`,
    );
}

if (!clientEnv.success) {
    console.error(
        "Invalid client environment variables:",
        z.treeifyError(clientEnv.error),
    );

    throw new Error(
        "Invalid client environment variables",
    );
}

export const env = {
    ...serverEnv.data,
    ...clientEnv.data,
};
