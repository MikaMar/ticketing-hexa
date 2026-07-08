import { EventFullError } from '../errors/EventFullError'
import { InvalidEventError } from '../errors/InvalidEventError'

export class Event {
  private _availableSeats: number

  constructor(
    public readonly id: string,
    public readonly name: string,
    public readonly organizationId: string,
    public readonly capacity: number,
    availableSeats: number,
    public readonly date: Date,
    public readonly priceInCents: number,
    public readonly refundEnabled: boolean = false,
    public readonly refundPercentage: number = 0,
  ) {
    if (capacity < 0) throw new InvalidEventError('Capacity cannot be negative')
    if (availableSeats < 0) throw new InvalidEventError('Available seats cannot be negative')
    if (availableSeats > capacity) throw new InvalidEventError('Available seats cannot exceed capacity')
    if (priceInCents < 0) throw new InvalidEventError('priceInCents cannot be negative')
    if (refundPercentage < 0 || refundPercentage > 100) throw new InvalidEventError('refundPercentage must be between 0 and 100')
    this._availableSeats = availableSeats
  }

  get availableSeats(): number {
    return this._availableSeats
  }

  hasAvailableSeats(): boolean {
    return this._availableSeats > 0
  }

  reserveSeat(): void {
    if (!this.hasAvailableSeats()) throw new EventFullError(this.id)
    this._availableSeats--
  }

  toJson() {
    return {
      id: this.id,
      name: this.name,
      organizationId: this.organizationId,
      capacity: this.capacity,
      date: this.date,
      priceInCents: this.priceInCents,
      refundEnabled: this.refundEnabled,
      refundPercentage: this.refundPercentage,
      availableSeats: this.availableSeats
    }
  }
}
