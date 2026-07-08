import { eq, isNull } from 'drizzle-orm'
import { ResultAsync } from 'neverthrow'
import type { OutboxRepository } from '../../../domain/ports/repositories/OutboxRepository'
import type { OutboxMessage } from '../../../domain/events/OutboxMessage'
import { RepositoryError } from '../../../domain/errors/RepositoryError'
import type { DrizzleDb } from './client'
import { outboxMessages } from './schema'
import { toDomain, toRow } from './mappers/outboxMessage.mapper'
import { describeCause } from './describeCause'

export class DrizzleOutboxRepository implements OutboxRepository {
  constructor(private readonly db: DrizzleDb) {}

  save(message: OutboxMessage): ResultAsync<void, RepositoryError> {
    const row = toRow(message)
    return ResultAsync.fromPromise(
      this.db
        .insert(outboxMessages)
        .values(row)
        .onConflictDoUpdate({ target: outboxMessages.id, set: row })
        .then(() => undefined),
      cause => new RepositoryError(`Failed to save outbox message ${message.id}: ${describeCause(cause)}`),
    )
  }

  findUnprocessed(): ResultAsync<OutboxMessage[], RepositoryError> {
    return ResultAsync.fromPromise(
      this.db.select().from(outboxMessages).where(isNull(outboxMessages.processedAt)),
      cause => new RepositoryError(`Failed to find unprocessed outbox messages: ${describeCause(cause)}`),
    ).map(rows => rows.map(toDomain))
  }

  markProcessed(id: string): ResultAsync<void, RepositoryError> {
    return ResultAsync.fromPromise(
      this.db
        .update(outboxMessages)
        .set({ processedAt: new Date() })
        .where(eq(outboxMessages.id, id))
        .then(() => undefined),
      cause => new RepositoryError(`Failed to mark outbox message ${id} as processed: ${describeCause(cause)}`),
    )
  }
}
