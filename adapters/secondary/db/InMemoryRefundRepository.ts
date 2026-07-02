import type { RefundRepository } from '../../../domain/ports/RefundRepository'
import type { Refund } from '../../../domain/entities/Refund'

export class InMemoryRefundRepository implements RefundRepository {
  private store: Refund[] = []

  async save(refund: Refund): Promise<void> { this.store.push(refund) }

  async findByTicketId(ticketId: string): Promise<Refund | null> {
    return this.store.find(r => r.ticketId === ticketId) ?? null
  }
}
