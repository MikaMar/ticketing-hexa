import { DomainError } from './domain-error';

export class InvalidTicketError extends DomainError {
  constructor(message: string) {
    super(message);
  }
}
