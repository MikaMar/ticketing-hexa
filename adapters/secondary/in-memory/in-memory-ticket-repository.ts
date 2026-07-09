import { okAsync, type ResultAsync } from 'neverthrow';
import type { TicketRepository } from '../../../domain/ports/repositories/ticket-repository';
import type { Ticket } from '../../../domain/entities/ticket';
import type { RepositoryError } from '../../../domain/errors/repository-error';
import { cloneEntity } from './clone-entity';

export class InMemoryTicketRepository implements TicketRepository {
  private store = new Map<string, Ticket>();

  findById(id: string): ResultAsync<Ticket | null, RepositoryError> {
    const ticket = this.store.get(id);
    return okAsync(ticket ? cloneEntity(ticket) : null);
  }

  findByEventIdAndUserId(
    eventId: string,
    userId: string,
  ): ResultAsync<Ticket | null, RepositoryError> {
    const ticket = [...this.store.values()].find(
      (t) => t.eventId === eventId && t.userId === userId,
    );
    return okAsync(ticket ? cloneEntity(ticket) : null);
  }

  save(ticket: Ticket): ResultAsync<void, RepositoryError> {
    this.store.set(ticket.id, cloneEntity(ticket));
    return okAsync(undefined);
  }

  /** Transactional support (see InMemoryUnitOfWork). */
  snapshot(): Map<string, Ticket> {
    return new Map(this.store);
  }
  restore(snapshot: Map<string, Ticket>): void {
    this.store = snapshot;
  }
}
