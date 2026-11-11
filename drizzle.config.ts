import { config } from 'dotenv';
import { defineConfig } from 'drizzle-kit';
import { createDrizzlePostgresCredentials } from './src/lib/db/drizzle-connection';

config({ path: ['.env.local', '.env'], quiet: true });

const connectionUrl = process.env.DIRECT_URL || process.env.DATABASE_URL;
if (!connectionUrl) {
    throw new Error('DATABASE_URL or DIRECT_URL is required for Drizzle Kit.');
}

const nodeEnv =
    process.env.NODE_ENV === 'production' || process.env.NODE_ENV === 'test'
        ? process.env.NODE_ENV
        : 'development';

export default defineConfig({
    schema: './src/lib/db/schema.ts',
    out: './drizzle',
    dialect: 'postgresql',
    dbCredentials: createDrizzlePostgresCredentials(
        connectionUrl,
        process.env.DATABASE_SSL_CA,
        nodeEnv
    ),
});
