import { Event } from '../../../../domain/entities/event';
import { Money } from '../../../../domain/value-objects/money';
import { events } from '../schema';

type EventRow = typeof events.$inferSelect;

export function toDomain(row: EventRow): Event {
  return new Event(
    row.id,
    row.name,
    row.organizationId,
    row.capacity,
    row.availableSeats,
    row.date,
    Money.create(row.priceInCents),
    row.refundEnabled,
    row.refundPercentage,
  );
}

export function toRow(event: Event) {
  return {
    id: event.id,
    name: event.name,
    organizationId: event.organizationId,
    capacity: event.capacity,
    availableSeats: event.availableSeats,
    date: event.date,
    priceInCents: event.price.amountInCents,
    refundEnabled: event.refundEnabled,
    refundPercentage: event.refundPercentage,
  };
}
