import { PaymentNotScheduledError } from '../errors/payment-not-scheduled-error';

export type PaymentStatus = 'scheduled' | 'completed' | 'cancelled';
export type PaymentOrigin = 'purchase' | 'ticket_upgrade';

export class Payment {
  constructor(
    public readonly id: number,
    public readonly orderId: number,
    public readonly origin: PaymentOrigin,
    private _status: PaymentStatus,
    private _stripeId: string | null,
  ) {}

  get status(): PaymentStatus {
    return this._status;
  }

  get stripeId(): string | null {
    return this._stripeId;
  }

  isScheduled(): boolean {
    return this._status === 'scheduled';
  }

  settle(chargeId: string | null): void {
    if (!this.isScheduled()) {
      throw new PaymentNotScheduledError(this.id, this._status);
    }
    this._status = 'completed';
    this._stripeId = chargeId;
  }
}
