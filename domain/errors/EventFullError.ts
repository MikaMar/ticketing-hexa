import { DomainError } from './DomainError'

export class EventFullError extends DomainError {
  constructor(eventId: string) {
    super(`Event is full: ${eventId}`)
  }
}
