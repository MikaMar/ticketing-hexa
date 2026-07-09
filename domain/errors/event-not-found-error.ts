import { DomainError } from './domain-error';

export class EventNotFoundError extends DomainError {
  constructor(eventId: string) {
    super(`Event not found: ${eventId}`);
  }
}
