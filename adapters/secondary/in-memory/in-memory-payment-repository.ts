import { okAsync, type ResultAsync } from 'neverthrow';
import type { PaymentRepository } from '../../../domain/ports/repositories/payment-repository';
import { Payment } from '../../../domain/entities/payment';
import type { RepositoryError } from '../../../domain/errors/repository-error';
import { cloneEntity } from './clone-entity';

export class InMemoryPaymentRepository implements PaymentRepository {
  private store = new Map<number, Payment>();

  seed(payment: Payment): void {
    this.store.set(payment.id, cloneEntity(payment));
  }

  findUpgradePayment(
    orderId: number,
    paymentId: number,
  ): ResultAsync<Payment | null, RepositoryError> {
    const payment = this.store.get(paymentId);
    if (!payment || payment.orderId !== orderId || payment.origin !== 'ticket_upgrade') {
      return okAsync(null);
    }
    return okAsync(cloneEntity(payment));
  }

  save(payment: Payment): ResultAsync<void, RepositoryError> {
    this.store.set(payment.id, cloneEntity(payment));
    return okAsync(undefined);
  }

  snapshot(): Map<number, Payment> {
    return new Map(this.store);
  }

  restore(snapshot: Map<number, Payment>): void {
    this.store = snapshot;
  }
}
