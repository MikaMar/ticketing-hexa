import { DomainError } from './domain-error';

export class InvalidMoneyError extends DomainError {
  constructor(amountInCents: number) {
    super(`Invalid amount in cents: "${amountInCents}"`);
  }
}
