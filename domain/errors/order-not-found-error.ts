import { DomainError } from './domain-error';

export class OrderNotFoundError extends DomainError {
  constructor(orderId: number) {
    super(`Order "${orderId}" not found`);
  }
}
