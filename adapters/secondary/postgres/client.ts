import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres'
import { Pool } from 'pg'
import * as schema from './schema'

export type DrizzleDb = NodePgDatabase<typeof schema>

export function createDrizzleClient(connectionString: string): DrizzleDb {
  const pool = new Pool({ connectionString })
  return drizzle(pool, { schema })
}
