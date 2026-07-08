import type { OutboxMessage } from '../../../../domain/events/OutboxMessage'
import { outboxMessages } from '../schema'

type OutboxMessageRow = typeof outboxMessages.$inferSelect

export function toDomain(row: OutboxMessageRow): OutboxMessage {
  return {
    id: row.id,
    eventType: row.eventType,
    payload: row.payload,
    createdAt: row.createdAt,
    processedAt: row.processedAt,
  }
}

export function toRow(message: OutboxMessage) {
  return {
    id: message.id,
    eventType: message.eventType,
    payload: message.payload,
    createdAt: message.createdAt,
    processedAt: message.processedAt,
  }
}
