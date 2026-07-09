import { drizzle } from 'drizzle-orm/node-postgres';
import type { NodePgQueryResultHKT } from 'drizzle-orm/node-postgres';
import type { PgDatabase } from 'drizzle-orm/pg-core';
import { Pool } from 'pg';
import * as schema from './schema';

export type DrizzleDb = PgDatabase<NodePgQueryResultHKT, typeof schema>;

export function createDrizzleClient(connectionString: string): DrizzleDb {
  const pool = new Pool({ connectionString });
  return drizzle(pool, { schema });
}
