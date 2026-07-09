import { okAsync, type ResultAsync } from 'neverthrow';
import type { EventRepository } from '../../../domain/ports/repositories/event-repository';
import type { Event } from '../../../domain/entities/event';
import type { RepositoryError } from '../../../domain/errors/repository-error';
import { cloneEntity } from './clone-entity';

export class InMemoryEventRepository implements EventRepository {
  private store = new Map<string, Event>();

  seed(event: Event): void {
    this.store.set(event.id, cloneEntity(event));
  }

  findById(id: string): ResultAsync<Event | null, RepositoryError> {
    // Value semantics, like a real database row: mutating the returned
    // entity has no effect on persisted state until save() is called.
    const event = this.store.get(id);
    return okAsync(event ? cloneEntity(event) : null);
  }

  save(event: Event): ResultAsync<void, RepositoryError> {
    this.store.set(event.id, cloneEntity(event));
    return okAsync(undefined);
  }

  /** Transactional support (see InMemoryUnitOfWork). */
  snapshot(): Map<string, Event> {
    return new Map(this.store);
  }
  restore(snapshot: Map<string, Event>): void {
    this.store = snapshot;
  }
}
