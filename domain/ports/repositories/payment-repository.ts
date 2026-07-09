import type { ResultAsync } from 'neverthrow';
import type { Payment } from '../../entities/payment';
import type { RepositoryError } from '../../errors/repository-error';

export interface PaymentRepository {
  findUpgradePayment(
    orderId: number,
    paymentId: number,
  ): ResultAsync<Payment | null, RepositoryError>;
  save(payment: Payment): ResultAsync<void, RepositoryError>;
}
