import { DomainError } from './domain-error';

export class RepositoryError extends DomainError {
  constructor(message: string) {
    super(message);
  }
}
