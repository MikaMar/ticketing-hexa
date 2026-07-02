import type { TicketCancelledPayload } from '../events/TicketCancelled'

export type OutboxEventType = 'TicketCancelled'

export interface OutboxMessage {
  id: string
  eventType: OutboxEventType
  payload: TicketCancelledPayload
  createdAt: Date
  processedAt: Date | null
}
