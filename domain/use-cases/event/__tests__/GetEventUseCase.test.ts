import { describe, it, expect, beforeEach } from 'vitest'
import { GetEventUseCase } from '../GetEventUseCase'
import { Event } from '../../../entities/Event'
import type { EventRepository } from '../../../ports/EventRepository'
import { EventNotFoundError } from '../../../errors/EventNotFoundError'

class InMemoryEventRepository implements EventRepository {
  private store = new Map<string, Event>()
  seed(event: Event) { this.store.set(event.id, event) }
  async findById(id: string) { return this.store.get(id) ?? null }
  async save(event: Event) { this.store.set(event.id, event) }
}

describe('GetEventUseCase', () => {
  let eventRepository: InMemoryEventRepository
  let getEventUseCase: GetEventUseCase

  beforeEach(() => {
    eventRepository = new InMemoryEventRepository()
    getEventUseCase = new GetEventUseCase(eventRepository)
  })

  it('returns the event when it exists', async () => {
    eventRepository.seed(new Event('event-1', 'Techno Night', 'org-1', 200, 200, new Date('2026-12-31'), 1000))

    const event = await getEventUseCase.execute({ eventId: 'event-1' })

    expect(event.id).toBe('event-1')
    expect(event.name).toBe('Techno Night')
  })

  it('throws EventNotFoundError when the event does not exist', async () => {
    await expect(getEventUseCase.execute({ eventId: 'unknown-event' }))
      .rejects.toThrow(EventNotFoundError)
  })
})
