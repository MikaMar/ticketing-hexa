import { err, type Result } from 'neverthrow'
import type { TransactionContext, UnitOfWork } from '../../../domain/ports/UnitOfWork'
import { RepositoryError } from '../../../domain/errors/RepositoryError'
import type { InMemoryEventRepository } from './InMemoryEventRepository'
import type { InMemoryUserRepository } from './InMemoryUserRepository'
import type { InMemoryTicketRepository } from './InMemoryTicketRepository'

/**
 * In-memory implementation of the UnitOfWork port.
 *
 * - Isolation: transactions are serialized through an async queue — the
 *   in-memory equivalent of `SELECT ... FOR UPDATE` / SERIALIZABLE. No two
 *   transactions can interleave between a read and a subsequent write.
 * - Atomicity: each store is snapshotted when the transaction starts and
 *   restored if the work resolves with `err` or throws, so partial writes
 *   are never observable outside a failed transaction.
 */
export class InMemoryUnitOfWork implements UnitOfWork {
  private queue: Promise<unknown> = Promise.resolve()

  constructor(
    private readonly eventRepository: InMemoryEventRepository,
    private readonly userRepository: InMemoryUserRepository,
    private readonly ticketRepository: InMemoryTicketRepository,
  ) {}

  run<T, E>(
    work: (tx: TransactionContext) => Promise<Result<T, E>>,
  ): Promise<Result<T, E | RepositoryError>> {
    const execution = this.queue.then(() => this.runExclusive(work))
    // Keep the queue alive whatever the outcome of this transaction.
    this.queue = execution.then(() => undefined, () => undefined)
    return execution
  }

  private async runExclusive<T, E>(
    work: (tx: TransactionContext) => Promise<Result<T, E>>,
  ): Promise<Result<T, E | RepositoryError>> {
    const events = this.eventRepository.snapshot()
    const users = this.userRepository.snapshot()
    const tickets = this.ticketRepository.snapshot()

    const rollback = (): void => {
      this.eventRepository.restore(events)
      this.userRepository.restore(users)
      this.ticketRepository.restore(tickets)
    }

    try {
      const result = await work({
        eventRepository: this.eventRepository,
        userRepository: this.userRepository,
        ticketRepository: this.ticketRepository,
      })
      if (result.isErr()) rollback()
      return result
    } catch (cause) {
      rollback()
      const message = cause instanceof Error ? cause.message : String(cause)
      return err(new RepositoryError(`Transaction aborted: ${message}`))
    }
  }
}
