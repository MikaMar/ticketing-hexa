import { DomainError } from './domain-error';

export class InvalidEmailError extends DomainError {
  constructor(value: string) {
    super(`Invalid email address: "${value}"`);
  }
}
