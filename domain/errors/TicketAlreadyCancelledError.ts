import { DomainError } from './DomainError'

export class TicketAlreadyCancelledError extends DomainError {
  constructor(ticketId: string) {
    super(`Ticket already cancelled: ${ticketId}`)
  }
}
