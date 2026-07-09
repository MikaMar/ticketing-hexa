import { InvalidRefundError } from '../errors/invalid-refund-error';

export type RefundReason = 'cancellation';

export class Refund {
  constructor(
    public readonly id: string,
    public readonly ticketId: string,
    public readonly reason: RefundReason,
    public readonly amountInCents: number,
    public readonly rebateReclaimedAmountInCents: number,
    public readonly createdAt: Date,
  ) {
    if (amountInCents < 0) {
      throw new InvalidRefundError('amountInCents cannot be negative');
    }
    if (rebateReclaimedAmountInCents < 0) {
      throw new InvalidRefundError('rebateReclaimedAmountInCents cannot be negative');
    }
  }

  toJson() {
    return {
      id: this.id,
      ticketId: this.ticketId,
      reason: this.reason,
      amountInCents: this.amountInCents,
      rebateReclaimedAmountInCents: this.rebateReclaimedAmountInCents,
      createdAt: this.createdAt,
    };
  }
}
