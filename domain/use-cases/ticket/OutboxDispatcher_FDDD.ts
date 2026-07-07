import type { ResultAsync } from 'neverthrow'
import type { OutboxMessage } from '../../events/OutboxMessage'
import type { RepositoryError } from '../../errors/RepositoryError'
import type { makeRefundIssuer } from './RefundIssuer_FDDD'

export interface OutboxDispatcherDeps_FDDD {
  findUnprocessedMessages: () => ResultAsync<OutboxMessage[], RepositoryError>
  markMessageProcessed: (id: string) => ResultAsync<void, RepositoryError>
  refundIssuer: ReturnType<typeof makeRefundIssuer>
}

export function makeOutboxDispatcher(deps: OutboxDispatcherDeps_FDDD) {
  return {
    async processPending(): Promise<void> {
      const pendingResult = await deps.findUnprocessedMessages()
      if (pendingResult.isErr()) return

      for (const message of pendingResult.value) {
        if (message.eventType === 'TicketCancelled') {
          const refundResult = await deps.refundIssuer.execute({ ticketId: message.payload.ticketId, reason: 'cancellation' })
          if (refundResult.isErr()) continue // left unprocessed intentionally, retried on the next processPending() call
        }
        await deps.markMessageProcessed(message.id)
      }
    },
  }
}
