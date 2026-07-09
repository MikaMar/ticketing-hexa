import type { Ticket } from '../entities/ticket';

export interface TicketDtoExtra {
  refundedAmountInCents?: number | null;
  rebateReclaimedAmountInCents?: number | null;
}

export class TicketDto {
  private constructor(
    public readonly id: string,
    public readonly eventId: string,
    public readonly userId: string,
    public readonly status: string,
    public readonly purchasedAt: Date,
    public readonly pricePaidInCents: number,
    public readonly feesInCents: number,
    public readonly rebateAmountInCents: number,
    public readonly rebateBeneficiary: string | null,
    public readonly cancelledAt: Date | null,
    public readonly refundedAmountInCents: number | null = null,
    public readonly rebateReclaimedAmountInCents: number | null = null,
  ) {}

  static fromDomain(ticket: Ticket, extra?: TicketDtoExtra): TicketDto {
    return new TicketDto(
      ticket.id,
      ticket.eventId,
      ticket.userId,
      ticket.status,
      ticket.purchasedAt,
      ticket.pricePaidInCents,
      ticket.feesInCents,
      ticket.rebateAmountInCents,
      ticket.rebateBeneficiary,
      ticket.cancelledAt,
      extra?.refundedAmountInCents ?? null,
      extra?.rebateReclaimedAmountInCents ?? null,
    );
  }

  toJSON() {
    return {
      id: this.id,
      eventId: this.eventId,
      userId: this.userId,
      status: this.status,
      purchasedAt: this.purchasedAt,
      pricePaidInCents: this.pricePaidInCents,
      feesInCents: this.feesInCents,
      rebateAmountInCents: this.rebateAmountInCents,
      rebateBeneficiary: this.rebateBeneficiary,
      cancelledAt: this.cancelledAt,
      ...(this.refundedAmountInCents !== null || this.rebateReclaimedAmountInCents !== null
        ? {
            refundedAmountInCents: this.refundedAmountInCents,
            rebateReclaimedAmountInCents: this.rebateReclaimedAmountInCents,
          }
        : {}),
    };
  }
}
