import type { ResultAsync } from 'neverthrow';
import type { Order } from '../../entities/order';
import type { RepositoryError } from '../../errors/repository-error';

export interface OrderRepository {
  findById(id: number): ResultAsync<Order | null, RepositoryError>;
  save(order: Order): ResultAsync<void, RepositoryError>;
}
