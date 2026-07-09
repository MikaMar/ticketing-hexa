import { DomainError } from './domain-error';

export class PaymentNotScheduledError extends DomainError {
  constructor(paymentId: number, status: string) {
    super(`Payment "${paymentId}" cannot be settled: status is "${status}", expected "scheduled"`);
  }
}
