import { describe, it, expect, beforeEach } from 'vitest'
import { okAsync, type ResultAsync } from 'neverthrow'
import { GetEventUseCase } from '../GetEventUseCase'
import { Event } from '../../../entities/Event'
import type { EventRepository } from '../../../ports/repositories/EventRepository'
import type { RepositoryError } from '../../../errors/RepositoryError'
import { EventNotFoundError } from '../../../errors/EventNotFoundError'

class InMemoryEventRepository implements EventRepository {
  private store = new Map<string, Event>()
  seed(event: Event) { this.store.set(event.id, event) }
  findById(id: string): ResultAsync<Event | null, RepositoryError> {
    return okAsync(this.store.get(id) ?? null)
  }
  save(event: Event): ResultAsync<void, RepositoryError> {
    this.store.set(event.id, event)
    return okAsync(undefined)
  }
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

    const result = await getEventUseCase.execute({ eventId: 'event-1' })

    const event = result._unsafeUnwrap()
    expect(event.id).toBe('event-1')
    expect(event.name).toBe('Techno Night')
  })

  it('returns an error result with EventNotFoundError when the event does not exist', async () => {
    const result = await getEventUseCase.execute({ eventId: 'unknown-event' })

    expect(result._unsafeUnwrapErr()).toBeInstanceOf(EventNotFoundError)
  })
})
