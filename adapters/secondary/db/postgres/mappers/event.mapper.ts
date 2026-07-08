import { Event } from '../../../../../domain/entities/Event'
import { events } from '../schema'

type EventRow = typeof events.$inferSelect

export function toDomain(row: EventRow): Event {
  return new Event(
    row.id,
    row.name,
    row.organizationId,
    row.capacity,
    row.availableSeats,
    row.date,
    row.priceInCents,
    row.refundEnabled,
    row.refundPercentage,
  )
}

export function toRow(event: Event) {
  return {
    id: event.id,
    name: event.name,
    organizationId: event.organizationId,
    capacity: event.capacity,
    availableSeats: event.availableSeats,
    date: event.date,
    priceInCents: event.priceInCents,
    refundEnabled: event.refundEnabled,
    refundPercentage: event.refundPercentage,
  }
}