import { eq } from 'drizzle-orm'
import { ResultAsync } from 'neverthrow'
import type { EventRepository } from '../../../../domain/ports/repositories/EventRepository'
import { Event } from '../../../../domain/entities/Event'
import { RepositoryError } from '../../../../domain/errors/RepositoryError'
import type { DrizzleDb } from './client'
import { events } from './schema'
import {toDomain,toRow} from './mappers/event.mapper'




function describeCause(cause: unknown): string {
  return cause instanceof Error ? cause.message : String(cause)
}

export class DrizzleEventRepository implements EventRepository {
  constructor(private readonly db: DrizzleDb) {}

  findById(id: string): ResultAsync<Event | null, RepositoryError> {
    return ResultAsync.fromPromise(
      this.db.select().from(events).where(eq(events.id, id)).limit(1),
      cause => new RepositoryError(`Failed to find event ${id}: ${describeCause(cause)}`),
    ).map(rows => (rows[0] ? toDomain(rows[0]) : null))
  }

  save(event: Event): ResultAsync<void, RepositoryError> {
    const row = toRow(event)
    return ResultAsync.fromPromise(
      this.db.insert(events).values(row).onConflictDoUpdate({ target: events.id, set: row }).then(() => undefined),
      cause => new RepositoryError(`Failed to save event ${event.id}: ${describeCause(cause)}`),
    )
  }
}
