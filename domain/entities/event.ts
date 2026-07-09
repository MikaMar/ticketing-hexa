import { EventFullError } from '../errors/event-full-error';
import { InvalidEventError } from '../errors/invalid-event-error';
import { Money } from '../value-objects/money';

export class Event {
  private _availableSeats: number;

  constructor(
    public readonly id: string,
    public readonly name: string,
    public readonly organizationId: string,
    public readonly capacity: number,
    availableSeats: number,
    public readonly date: Date,
    public readonly price: Money,
    public readonly refundEnabled: boolean = false,
    public readonly refundPercentage: number = 0,
  ) {
    if (capacity < 0) {
      throw new InvalidEventError('Capacity cannot be negative');
    }
    if (availableSeats < 0) {
      throw new InvalidEventError('Available seats cannot be negative');
    }
    if (availableSeats > capacity) {
      throw new InvalidEventError('Available seats cannot exceed capacity');
    }
    if (refundPercentage < 0 || refundPercentage > 100) {
      throw new InvalidEventError('refundPercentage must be between 0 and 100');
    }
    this._availableSeats = availableSeats;
  }

  get availableSeats(): number {
    return this._availableSeats;
  }

  hasAvailableSeats(): boolean {
    return this._availableSeats > 0;
  }

  reserveSeat(): void {
    if (!this.hasAvailableSeats()) {
      throw new EventFullError(this.id);
    }
    this._availableSeats--;
  }

  toJson() {
    return {
      id: this.id,
      name: this.name,
      organizationId: this.organizationId,
      capacity: this.capacity,
      date: this.date,
      priceInCents: this.price.amountInCents,
      refundEnabled: this.refundEnabled,
      refundPercentage: this.refundPercentage,
      availableSeats: this.availableSeats,
    };
  }
}
