import { DomainError } from './DomainError'

export class InvalidTicketError extends DomainError {
  constructor(message: string) {
    super(message)
  }
}
