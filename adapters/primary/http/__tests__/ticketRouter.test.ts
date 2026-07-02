import { describe, it, expect, beforeEach } from 'vitest'
import { buildApp } from '../app'
import { BuyTicketUseCase } from '../../../../domain/use-cases/BuyTicketUseCase'
import { InMemoryEventRepository } from '../../../secondary/db/InMemoryEventRepository'
import { InMemoryUserRepository } from '../../../secondary/db/InMemoryUserRepository'
import { InMemoryTicketRepository } from '../../../secondary/db/InMemoryTicketRepository'
import { Event } from '../../../../domain/entities/Event'
import { User } from '../../../../domain/entities/User'
import { Email } from '../../../../domain/value-objects/Email'

const SEEDED_EVENT_ID = 'event-1'
const SEEDED_USER_ID = 'user-1'

function buildTestApp() {
  const eventRepository = new InMemoryEventRepository()
  const userRepository = new InMemoryUserRepository()
  const ticketRepository = new InMemoryTicketRepository()

  eventRepository.seed(new Event(SEEDED_EVENT_ID, 'Techno Night', 'org-1', 200, 200, new Date('2026-12-31')))
  userRepository.seed(new User(SEEDED_USER_ID, Email.create('alice@example.com'), 'Alice'))

  const buyTicket = new BuyTicketUseCase(
    eventRepository,
    userRepository,
    ticketRepository,
    { generate: () => crypto.randomUUID() },
    { now: () => new Date() },
  )

  return buildApp({ buyTicket })
}

describe('POST /tickets', () => {
  let app: ReturnType<typeof buildApp>

  beforeEach(() => {
    app = buildTestApp()
  })

  it('returns 201 with the created ticket on valid purchase', async () => {
    const response = await app.request('/tickets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: SEEDED_USER_ID, eventId: SEEDED_EVENT_ID }),
    })

    expect(response.status).toBe(201)
    const createdTicket = await response.json()
    expect(createdTicket.eventId).toBe(SEEDED_EVENT_ID)
    expect(createdTicket.userId).toBe(SEEDED_USER_ID)
    expect(createdTicket.status).toBe('active')
  })

  it('returns 409 when user tries to buy a ticket for the same event twice', async () => {
    await app.request('/tickets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: SEEDED_USER_ID, eventId: SEEDED_EVENT_ID }),
    })

    const duplicatePurchaseResponse = await app.request('/tickets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: SEEDED_USER_ID, eventId: SEEDED_EVENT_ID }),
    })

    expect(duplicatePurchaseResponse.status).toBe(409)
  })

  it('returns 404 when event does not exist', async () => {
    const unknownEventResponse = await app.request('/tickets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: SEEDED_USER_ID, eventId: 'unknown-event' }),
    })

    expect(unknownEventResponse.status).toBe(404)
    const body = await unknownEventResponse.json()
    expect(body.error).toContain('unknown-event')
  })

  it('returns 404 when user does not exist', async () => {
    const unknownUserResponse = await app.request('/tickets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: 'unknown-user', eventId: SEEDED_EVENT_ID }),
    })

    expect(unknownUserResponse.status).toBe(404)
  })

  it('returns 400 when request body is invalid', async () => {
    const invalidPayloadResponse = await app.request('/tickets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: '' }),
    })

    expect(invalidPayloadResponse.status).toBe(400)
  })

  it('returns 409 when event has no available seats', async () => {
    const eventRepository = new InMemoryEventRepository()
    const userRepository = new InMemoryUserRepository()
    const ticketRepository = new InMemoryTicketRepository()

    eventRepository.seed(new Event(SEEDED_EVENT_ID, 'Sold Out Concert', 'org-1', 100, 0, new Date('2026-12-31')))
    userRepository.seed(new User(SEEDED_USER_ID, Email.create('alice@example.com'), 'Alice'))

    const buyTicket = new BuyTicketUseCase(
      eventRepository, userRepository, ticketRepository,
      { generate: () => crypto.randomUUID() },
      { now: () => new Date() },
    )

    const soldOutApp = buildApp({ buyTicket })
    const soldOutResponse = await soldOutApp.request('/tickets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: SEEDED_USER_ID, eventId: SEEDED_EVENT_ID }),
    })

    expect(soldOutResponse.status).toBe(409)
  })
})
