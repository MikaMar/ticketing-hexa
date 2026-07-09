import { okAsync, type ResultAsync } from 'neverthrow';
import type { InvoicingItemRepository } from '../../../domain/ports/repositories/invoicing-item-repository';
import type { InvoicingItem } from '../../../domain/entities/invoicing-item';
import type { RepositoryError } from '../../../domain/errors/repository-error';

export class InMemoryInvoicingItemRepository implements InvoicingItemRepository {
  private store: InvoicingItem[] = [];

  seed(item: InvoicingItem): void {
    this.store.push(item);
  }

  findReversibleItemsForShotguns(
    orderId: number,
    shotgunIds: number[],
  ): ResultAsync<InvoicingItem[], RepositoryError> {
    const ids = new Set(shotgunIds);
    return okAsync(
      this.store.filter((item) => item.orderId === orderId && ids.has(item.shotgunId)),
    );
  }

  saveMany(items: InvoicingItem[]): ResultAsync<void, RepositoryError> {
    this.store.push(...items);
    return okAsync(undefined);
  }

  all(): InvoicingItem[] {
    return [...this.store];
  }

  snapshot(): InvoicingItem[] {
    return [...this.store];
  }

  restore(snapshot: InvoicingItem[]): void {
    this.store = snapshot;
  }
}
