import { okAsync, type ResultAsync } from 'neverthrow'
import type { RefundRepository } from '../../../domain/ports/repositories/RefundRepository'
import type { Refund } from '../../../domain/entities/Refund'
import type { RepositoryError } from '../../../domain/errors/RepositoryError'

export class InMemoryRefundRepository implements RefundRepository {
  private store: Refund[] = []

  save(refund: Refund): ResultAsync<void, RepositoryError> {
    this.store.push(refund)
    return okAsync(undefined)
  }

  findByTicketId(ticketId: string): ResultAsync<Refund | null, RepositoryError> {
    return okAsync(this.store.find(r => r.ticketId === ticketId) ?? null)
  }
}
