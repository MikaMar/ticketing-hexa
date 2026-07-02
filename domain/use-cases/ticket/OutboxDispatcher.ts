import type { OutboxRepository } from '../../ports/OutboxRepository'
import type { RefundIssuer } from './RefundIssuer'

export class OutboxDispatcher {
  constructor(
    private readonly outboxRepo: OutboxRepository,
    private readonly refundIssuer: RefundIssuer,
  ) {}

  async processPending(): Promise<void> {
    const pendingMessages = await this.outboxRepo.findUnprocessed()

    for (const message of pendingMessages) {
      try {
        if (message.eventType === 'TicketCancelled') {
          await this.refundIssuer.execute({ ticketId: message.payload.ticketId, reason: 'cancellation' })
        }
        await this.outboxRepo.markProcessed(message.id)
      } catch {
        // left unprocessed intentionally, retried on the next processPending() call
      }
    }
  }
}
