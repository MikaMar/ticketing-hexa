import type { OutboxRepository } from '../../ports/repositories/OutboxRepository'
import type { RefundIssuer } from './RefundIssuer'

export class OutboxDispatcher {
  constructor(
    private readonly outboxRepo: OutboxRepository,
    private readonly refundIssuer: RefundIssuer,
  ) {}

  async processPending(): Promise<void> {
    const pendingResult = await this.outboxRepo.findUnprocessed()
    if (pendingResult.isErr()) return

    for (const message of pendingResult.value) {
      if (message.eventType === 'TicketCancelled') {
        const refundResult = await this.refundIssuer.execute({ ticketId: message.payload.ticketId, reason: 'cancellation' })
        if (refundResult.isErr()) continue // left unprocessed intentionally, retried on the next processPending() call
      }
      await this.outboxRepo.markProcessed(message.id)
    }
  }
}
