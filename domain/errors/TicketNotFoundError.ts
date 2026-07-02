import { DomainError } from './DomainError'

export class TicketNotFoundError extends DomainError {
  constructor(ticketId: string) {
    super(`Ticket not found: ${ticketId}`)
  }
}
