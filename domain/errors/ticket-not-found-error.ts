import { DomainError } from './domain-error';

export class TicketNotFoundError extends DomainError {
  constructor(ticketId: string) {
    super(`Ticket not found: ${ticketId}`);
  }
}
