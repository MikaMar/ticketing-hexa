import { okAsync, type ResultAsync } from 'neverthrow'
import type { OutboxRepository } from '../../../domain/ports/repositories/OutboxRepository'
import type { OutboxMessage } from '../../../domain/entities/OutboxMessage'
import type { RepositoryError } from '../../../domain/errors/RepositoryError'

export class InMemoryOutboxRepository implements OutboxRepository {
  private store = new Map<string, OutboxMessage>()

  save(message: OutboxMessage): ResultAsync<void, RepositoryError> {
    this.store.set(message.id, message)
    return okAsync(undefined)
  }

  findUnprocessed(): ResultAsync<OutboxMessage[], RepositoryError> {
    return okAsync([...this.store.values()].filter(m => m.processedAt === null))
  }

  markProcessed(id: string): ResultAsync<void, RepositoryError> {
    const message = this.store.get(id)
    if (message) this.store.set(id, { ...message, processedAt: new Date() })
    return okAsync(undefined)
  }
}
