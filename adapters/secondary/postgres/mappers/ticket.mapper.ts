import { Ticket } from '../../../../domain/entities/ticket';
import { tickets } from '../schema';

type TicketRow = typeof tickets.$inferSelect;

export function toDomain(row: TicketRow): Ticket {
  return new Ticket(
    row.id,
    row.eventId,
    row.userId,
    row.status,
    row.purchasedAt,
    row.pricePaidInCents,
    row.feesInCents,
    row.rebateAmountInCents,
    row.rebateBeneficiary,
    row.cancelledAt,
  );
}

export function toRow(ticket: Ticket) {
  return {
    id: ticket.id,
    eventId: ticket.eventId,
    userId: ticket.userId,
    status: ticket.status,
    purchasedAt: ticket.purchasedAt,
    pricePaidInCents: ticket.pricePaidInCents,
    feesInCents: ticket.feesInCents,
    rebateAmountInCents: ticket.rebateAmountInCents,
    rebateBeneficiary: ticket.rebateBeneficiary,
    cancelledAt: ticket.cancelledAt,
  };
}
