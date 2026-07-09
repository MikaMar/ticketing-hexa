import { okAsync, type ResultAsync } from 'neverthrow';
import type {
  OrderTaxContext,
  OrderTaxContextProjection,
} from '../../../domain/ports/read/order-tax-context-projection';
import type { RepositoryError } from '../../../domain/errors/repository-error';

export class InMemoryOrderTaxContextProjection implements OrderTaxContextProjection {
  private rows = new Map<number, OrderTaxContext>();

  seed(row: OrderTaxContext): void {
    this.rows.set(row.orderId, row);
  }

  findByOrderId(orderId: number): ResultAsync<OrderTaxContext | null, RepositoryError> {
    return okAsync(this.rows.get(orderId) ?? null);
  }
}
