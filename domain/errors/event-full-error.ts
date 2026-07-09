import { DomainError } from './domain-error';

export class EventFullError extends DomainError {
  constructor(eventId: string) {
    super(`Event is full: ${eventId}`);
  }
}
