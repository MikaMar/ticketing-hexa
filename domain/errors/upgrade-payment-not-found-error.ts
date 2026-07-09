import { DomainError } from './domain-error';

export class UpgradePaymentNotFoundError extends DomainError {
  constructor(paymentId: number) {
    super(`Upgrade payment "${paymentId}" not found`);
  }
}
