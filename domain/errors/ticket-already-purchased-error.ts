import { DomainError } from './domain-error';

export class TicketAlreadyPurchasedError extends DomainError {
  constructor(eventId: string, userId: string) {
    super(`User ${userId} already has a ticket for event ${eventId}`);
  }
}
