import { describe, it, expect, beforeEach } from 'vitest'
import { CreateEventUseCase } from '../CreateEventUseCase'
import { Event } from '../../../entities/Event'
import { Organization } from '../../../entities/Organization'
import type { EventRepository } from '../../../ports/EventRepository'
import type { OrganizationRepository } from '../../../ports/OrganizationRepository'
import { OrganizationNotFoundError } from '../../../errors/OrganizationNotFoundError'

class InMemoryEventRepository implements EventRepository {
  private store = new Map<string, Event>()
  async findById(id: string) { return this.store.get(id) ?? null }
  async save(event: Event) { this.store.set(event.id, event) }
}

class InMemoryOrganizationRepository implements OrganizationRepository {
  private store = new Map<string, Organization>()
  seed(organization: Organization) { this.store.set(organization.id, organization) }
  async findById(id: string) { return this.store.get(id) ?? null }
  async save(organization: Organization) { this.store.set(organization.id, organization) }
}

const FIXED_EVENT_ID = 'event-id-1'
const fixedIdGenerator = { generate: () => FIXED_EVENT_ID }
const EVENT_DATE = new Date('2026-12-31')

describe('CreateEventUseCase', () => {
  let eventRepository: InMemoryEventRepository
  let organizationRepository: InMemoryOrganizationRepository
  let createEventUseCase: CreateEventUseCase

  beforeEach(() => {
    eventRepository = new InMemoryEventRepository()
    organizationRepository = new InMemoryOrganizationRepository()
    createEventUseCase = new CreateEventUseCase(eventRepository, organizationRepository, fixedIdGenerator)
  })

  it('creates an event with all seats available and the given price', async () => {
    organizationRepository.seed(new Organization('org-1', 'Shotgun'))

    const event = await createEventUseCase.execute({
      organizationId: 'org-1',
      name: 'Techno Night',
      capacity: 200,
      date: EVENT_DATE,
      priceInCents: 1000,
    })

    expect(event.id).toBe(FIXED_EVENT_ID)
    expect(event.organizationId).toBe('org-1')
    expect(event.name).toBe('Techno Night')
    expect(event.capacity).toBe(200)
    expect(event.availableSeats).toBe(200)
    expect(event.priceInCents).toBe(1000)
    expect(event.refundEnabled).toBe(false)
    expect(event.refundPercentage).toBe(0)
  })

  it('creates an event with the given refund policy when provided', async () => {
    organizationRepository.seed(new Organization('org-1', 'Shotgun'))

    const event = await createEventUseCase.execute({
      organizationId: 'org-1',
      name: 'Jazz Night',
      capacity: 100,
      date: EVENT_DATE,
      priceInCents: 1000,
      refundEnabled: true,
      refundPercentage: 80,
    })

    expect(event.refundEnabled).toBe(true)
    expect(event.refundPercentage).toBe(80)
  })

  it('persists the created event', async () => {
    organizationRepository.seed(new Organization('org-1', 'Shotgun'))

    await createEventUseCase.execute({
      organizationId: 'org-1', name: 'Techno Night', capacity: 200, date: EVENT_DATE, priceInCents: 1000,
    })

    const persistedEvent = await eventRepository.findById(FIXED_EVENT_ID)
    expect(persistedEvent?.name).toBe('Techno Night')
  })

  it('throws OrganizationNotFoundError when the organization does not exist', async () => {
    await expect(createEventUseCase.execute({
      organizationId: 'unknown-org', name: 'Techno Night', capacity: 200, date: EVENT_DATE, priceInCents: 1000,
    })).rejects.toThrow(OrganizationNotFoundError)
  })
})
