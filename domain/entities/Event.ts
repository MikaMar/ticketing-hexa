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
  ) {
    if (capacity < 0) throw new InvalidEventError('Capacity cannot be negative')
    if (availableSeats < 0) throw new InvalidEventError('Available seats cannot be negative')
    if (availableSeats > capacity) throw new InvalidEventError('Available seats cannot exceed capacity')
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
}
