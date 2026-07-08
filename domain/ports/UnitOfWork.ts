import type { Result } from 'neverthrow'
import type { EventRepository } from './repositories/EventRepository'
import type { UserRepository } from './repositories/UserRepository'
import type { TicketRepository } from './repositories/TicketRepository'
import type { RepositoryError } from '../errors/RepositoryError'

/** Repositories scoped to a single atomic transaction. */
export interface TransactionContext {
  eventRepository: EventRepository
  userRepository: UserRepository
  ticketRepository: TicketRepository
}

/**
 * Runs `work` atomically and in isolation.
 *
 * - Commits when `work` resolves with `ok`.
 * - Rolls back every write performed through the context when `work`
 *   resolves with `err` or throws (the throw is surfaced as a RepositoryError).
 *
 * No concurrent transaction can interleave between a read and a subsequent
 * write performed through the context (the in-memory adapter serializes
 * transactions; a SQL adapter would use row locking / SERIALIZABLE).
 */
export interface UnitOfWork {
  run<T, E>(
    work: (tx: TransactionContext) => Promise<Result<T, E>>,
  ): Promise<Result<T, E | RepositoryError>>
}
