import { InvalidTicketError } from '../errors/invalid-ticket-error';
import { TicketAlreadyCancelledError } from '../errors/ticket-already-cancelled-error';

export type TicketStatus = 'active' | 'cancelled';
export type RebateBeneficiary = 'organizer' | 'user';

export class Ticket {
  private _status: TicketStatus;
  private _cancelledAt: Date | null = null;

  constructor(
    public readonly id: string,
    public readonly eventId: string,
    public readonly userId: string,
    status: TicketStatus,
    public readonly purchasedAt: Date,
    public readonly pricePaidInCents: number,
    public readonly feesInCents: number = 0,
    public readonly rebateAmountInCents: number = 0,
    public readonly rebateBeneficiary: RebateBeneficiary | null = null,
    cancelledAt: Date | null = null,
  ) {
    if (pricePaidInCents < 0) {
      throw new InvalidTicketError('pricePaidInCents cannot be negative');
    }
    if (feesInCents < 0) {
      throw new InvalidTicketError('feesInCents cannot be negative');
    }
    if (rebateAmountInCents < 0) {
      throw new InvalidTicketError('rebateAmountInCents cannot be negative');
    }
    if (rebateAmountInCents > feesInCents) {
      throw new InvalidTicketError('rebateAmountInCents cannot exceed feesInCents');
    }
    if (rebateAmountInCents > 0 && rebateBeneficiary === null) {
      throw new InvalidTicketError('rebateBeneficiary is required when rebateAmountInCents is set');
    }
    this._status = status;
    this._cancelledAt = cancelledAt;
  }

  get status(): TicketStatus {
    return this._status;
  }

  get cancelledAt(): Date | null {
    return this._cancelledAt;
  }

  cancel(cancelledAt: Date): void {
    if (this._status === 'cancelled') {
      throw new TicketAlreadyCancelledError(this.id);
    }
    this._status = 'cancelled';
    this._cancelledAt = cancelledAt;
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
    };
  }
}
