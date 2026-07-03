import type { ResultAsync } from 'neverthrow'
import type { OutboxMessage } from '../../entities/OutboxMessage'
import type { RepositoryError } from '../../errors/RepositoryError'

export interface OutboxRepository {
  save(message: OutboxMessage): ResultAsync<void, RepositoryError>
  findUnprocessed(): ResultAsync<OutboxMessage[], RepositoryError>
  markProcessed(id: string): ResultAsync<void, RepositoryError>
}
