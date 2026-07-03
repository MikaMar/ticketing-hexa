import { okAsync, type ResultAsync } from 'neverthrow'
import type { EventRepository } from '../../../domain/ports/repositories/EventRepository'
import type { Event } from '../../../domain/entities/Event'
import type { RepositoryError } from '../../../domain/errors/RepositoryError'

export class InMemoryEventRepository implements EventRepository {
  private store = new Map<string, Event>()

  seed(event: Event): void { this.store.set(event.id, event) }

  findById(id: string): ResultAsync<Event | null, RepositoryError> {
    return okAsync(this.store.get(id) ?? null)
  }

  save(event: Event): ResultAsync<void, RepositoryError> {
    this.store.set(event.id, event)
    return okAsync(undefined)
  }
}
