import type { ResultAsync } from 'neverthrow';
import type { InvoicingItem } from '../../entities/invoicing-item';
import type { RepositoryError } from '../../errors/repository-error';

export interface InvoicingItemRepository {
  findReversibleItemsForShotguns(
    orderId: number,
    shotgunIds: number[],
  ): ResultAsync<InvoicingItem[], RepositoryError>;
  saveMany(items: InvoicingItem[]): ResultAsync<void, RepositoryError>;
}
