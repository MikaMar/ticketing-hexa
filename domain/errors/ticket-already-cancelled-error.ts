import { DomainError } from './domain-error';

export class TicketAlreadyCancelledError extends DomainError {
  constructor(ticketId: string) {
    super(`Ticket already cancelled: ${ticketId}`);
  }
}
