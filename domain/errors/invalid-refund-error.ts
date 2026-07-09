import { DomainError } from './domain-error';

export class InvalidRefundError extends DomainError {
  constructor(message: string) {
    super(message);
  }
}
