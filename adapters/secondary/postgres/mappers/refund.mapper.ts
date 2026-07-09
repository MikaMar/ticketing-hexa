import { Refund } from '../../../../domain/entities/refund';
import { refunds } from '../schema';

type RefundRow = typeof refunds.$inferSelect;

export function toDomain(row: RefundRow): Refund {
  return new Refund(
    row.id,
    row.ticketId,
    row.reason,
    row.amountInCents,
    row.rebateReclaimedAmountInCents,
    row.createdAt,
  );
}

export function toRow(refund: Refund) {
  return {
    id: refund.id,
    ticketId: refund.ticketId,
    reason: refund.reason,
    amountInCents: refund.amountInCents,
    rebateReclaimedAmountInCents: refund.rebateReclaimedAmountInCents,
    createdAt: refund.createdAt,
  };
}
