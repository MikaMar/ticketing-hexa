import { okAsync, type ResultAsync } from 'neverthrow';
import type { OrderRepository } from '../../../domain/ports/repositories/order-repository';
import { Order } from '../../../domain/entities/order';
import type { RepositoryError } from '../../../domain/errors/repository-error';
import { cloneEntity } from './clone-entity';

export class InMemoryOrderRepository implements OrderRepository {
  private store = new Map<number, Order>();

  seed(order: Order): void {
    this.store.set(order.id, cloneEntity(order));
  }

  findById(id: number): ResultAsync<Order | null, RepositoryError> {
    const order = this.store.get(id);
    return okAsync(order ? cloneEntity(order) : null);
  }

  save(order: Order): ResultAsync<void, RepositoryError> {
    this.store.set(order.id, cloneEntity(order));
    return okAsync(undefined);
  }

  snapshot(): Map<number, Order> {
    return new Map(this.store);
  }

  restore(snapshot: Map<number, Order>): void {
    this.store = snapshot;
  }
}
