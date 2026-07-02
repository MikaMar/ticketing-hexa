import type { EventRepository } from '../../../domain/ports/EventRepository'
import type { Event } from '../../../domain/entities/Event'

export class InMemoryEventRepository implements EventRepository {
  private store = new Map<string, Event>()

  seed(event: Event): void { this.store.set(event.id, event) }
  async findById(id: string): Promise<Event | null> { return this.store.get(id) ?? null }
  async save(event: Event): Promise<void> { this.store.set(event.id, event) }
}
