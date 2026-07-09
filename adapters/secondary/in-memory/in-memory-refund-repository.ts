import { okAsync, type ResultAsync } from 'neverthrow';
import type { RefundRepository } from '../../../domain/ports/repositories/refund-repository';
import type { Refund } from '../../../domain/entities/refund';
import type { RepositoryError } from '../../../domain/errors/repository-error';
import { cloneEntity } from './clone-entity';

export class InMemoryRefundRepository implements RefundRepository {
  private store = new Map<string, Refund>();

  save(refund: Refund): ResultAsync<void, RepositoryError> {
    this.store.set(refund.id, cloneEntity(refund));
    return okAsync(undefined);
  }

  findByTicketId(ticketId: string): ResultAsync<Refund | null, RepositoryError> {
    const refund = [...this.store.values()].find((r) => r.ticketId === ticketId);
    return okAsync(refund ? cloneEntity(refund) : null);
  }

  /** Transactional support (see InMemoryUnitOfWork). */
  snapshot(): Map<string, Refund> {
    return new Map(this.store);
  }
  restore(snapshot: Map<string, Refund>): void {
    this.store = snapshot;
  }
}
