import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema';

const globalForPg = globalThis as unknown as {
  __pgPool?: Pool;
  __drizzleDb?: NodePgDatabase<typeof schema>;
};

export function getPool(): Pool {
  if (!globalForPg.__pgPool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error('DATABASE_URL environment variable is not set.');
    }

    const parsedPoolMax = Number(process.env.PG_POOL_MAX);
    const maxConnections =
      Number.isFinite(parsedPoolMax) && parsedPoolMax >= 1 && parsedPoolMax <= 50
        ? Math.trunc(parsedPoolMax)
        : process.env.VERCEL
          ? 3
          : 10;

    const pgSslEnabled = process.env.PG_SSL?.trim().toLowerCase() === 'true';
    const pgSslRejectUnauthorized =
      process.env.PG_SSL_REJECT_UNAUTHORIZED?.trim().toLowerCase() !== 'false';
    const pgSslCa = process.env.PG_SSL_CA?.trim();

    const ssl = pgSslEnabled
      ? {
          rejectUnauthorized: pgSslRejectUnauthorized,
          ...(pgSslCa ? { ca: pgSslCa.replace(/\\n/g, '\n') } : {}),
        }
      : undefined;

    globalForPg.__pgPool = new Pool({
      connectionString,
      ssl,
      max: maxConnections,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
      query_timeout: 10_000,
      statement_timeout: 10_000,
    });
  }
  return globalForPg.__pgPool;
}

export function getDb(): NodePgDatabase<typeof schema> {
  if (!globalForPg.__drizzleDb) {
    globalForPg.__drizzleDb = drizzle(getPool(), { schema });
  }
  return globalForPg.__drizzleDb;
}

export const pool = new Proxy({} as Pool, {
  get(_target, prop) {
    const instance = getPool();
    const value = Reflect.get(instance, prop, instance);
    return typeof value === 'function' ? value.bind(instance) : value;
  },
});

export const db = new Proxy({} as NodePgDatabase<typeof schema>, {
  get(_target, prop) {
    const instance = getDb();
    const value = Reflect.get(instance, prop, instance);
    return typeof value === 'function' ? value.bind(instance) : value;
  },
});

export * from './schema';
