import { createDrizzleClient } from '../adapters/secondary/postgres/client';
import { DrizzleEventRepository } from '../adapters/secondary/postgres/drizzle-event-repository';
import { DrizzleOrganizationRepository } from '../adapters/secondary/postgres/drizzle-organization-repository';
import { config } from './config';

export const idGenerator = { generate: () => crypto.randomUUID() };
export const clock = { now: () => new Date() };

// Shared across modules: the ticket module reads events created by the event
// module, and the event module validates organizations created by the
// organization module - so the db client and these two repositories are
// constructed once here rather than once per module.
export const db = createDrizzleClient(config.databaseUrl);
export const eventRepository = new DrizzleEventRepository(db);
export const organizationRepository = new DrizzleOrganizationRepository(db);
