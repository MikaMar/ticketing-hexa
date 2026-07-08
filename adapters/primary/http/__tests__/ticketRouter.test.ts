import { describe, it, expect, beforeEach } from 'vitest'
import { buildApp } from '../app'
import { BuyTicketUseCase } from '../../../../domain/use-cases/ticket/BuyTicketUseCase'
import { CancelTicketUseCase } from '../../../../domain/use-cases/ticket/CancelTicketUseCase'
import { RefundIssuer } from '../../../../domain/use-cases/ticket/RefundIssuer'
import { OutboxDispatcher } from '../../../../domain/use-cases/ticket/OutboxDispatcher'
import { InMemoryEventRepository } from '../../../secondary/db/InMemoryEventRepository'
import { InMemoryUserRepository } from '../../../secondary/db/InMemoryUserRepository'
import { InMemoryTicketRepository } from '../../../secondary/db/InMemoryTicketRepository'
import { InMemoryRefundRepository } from '../../../secondary/db/InMemoryRefundRepository'
import { InMemoryOutboxRepository } from '../../../secondary/db/InMemoryOutboxRepository'
import { InMemoryUnitOfWork } from '../../../secondary/db/InMemoryUnitOfWork'
import { Event } from '../../../../domain/entities/Event'
import { User } from '../../../../domain/entities/User'
import { Email } from '../../../../domain/value-objects/Email'

const SEEDED_EVENT_ID = 'event-1'
const REFUNDABLE_EVENT_ID = 'event-refundable'
const SEEDED_USER_ID = 'user-1'

function buildTestApp() {
  const eventRepository = new InMemoryEventRepository()
  const userRepository = new InMemoryUserRepository()
  const ticketRepository = new InMemoryTicketRepository()
  const refundRepository = new InMemoryRefundRepository()
  const outboxRepository = new InMemoryOutboxRepository()

  eventRepository.seed(new Event(SEEDED_EVENT_ID, 'Techno Night', 'org-1', 200, 200, new Date('2026-12-31'), 1000))
  eventRepository.seed(new Event(REFUNDABLE_EVENT_ID, 'Jazz Night', 'org-1', 100, 100, new Date('2026-12-31'), 1000, true, 50))
  userRepository.seed(new User(SEEDED_USER_ID, Email.create('alice@example.com'), 'Alice'))

  const idGenerator = { generate: () => crypto.randomUUID() }
  const clock = { now: () => new Date() }

  const unitOfWork = new InMemoryUnitOfWork(eventRepository, userRepository, ticketRepository)
  const buyTicket = new BuyTicketUseCase(unitOfWork, idGenerator, clock)
  const refundIssuer = new RefundIssuer(ticketRepository, eventRepository, refundRepository, idGenerator, clock)
  const outboxDispatcher = new OutboxDispatcher(outboxRepository, refundIssuer)
  const cancelTicket = new CancelTicketUseCase(ticketRepository, outboxRepository, idGenerator, clock, outboxDispatcher)

  return buildApp({ buyTicket, cancelTicket, refundRepository })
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

    eventRepository.seed(new Event(SEEDED_EVENT_ID, 'Sold Out Concert', 'org-1', 100, 0, new Date('2026-12-31'), 1000))
    userRepository.seed(new User(SEEDED_USER_ID, Email.create('alice@example.com'), 'Alice'))

    const refundRepository = new InMemoryRefundRepository()
    const outboxRepository = new InMemoryOutboxRepository()
    const idGenerator = { generate: () => crypto.randomUUID() }
    const clock = { now: () => new Date() }

    const unitOfWork = new InMemoryUnitOfWork(eventRepository, userRepository, ticketRepository)
    const buyTicket = new BuyTicketUseCase(unitOfWork, idGenerator, clock)
    const refundIssuer = new RefundIssuer(ticketRepository, eventRepository, refundRepository, idGenerator, clock)
    const outboxDispatcher = new OutboxDispatcher(outboxRepository, refundIssuer)
    const cancelTicket = new CancelTicketUseCase(ticketRepository, outboxRepository, idGenerator, clock, outboxDispatcher)

    const soldOutApp = buildApp({ buyTicket, cancelTicket, refundRepository })
    const soldOutResponse = await soldOutApp.request('/tickets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: SEEDED_USER_ID, eventId: SEEDED_EVENT_ID }),
    })

    expect(soldOutResponse.status).toBe(409)
  })
})

describe('POST /tickets/:id/cancel', () => {
  let app: ReturnType<typeof buildApp>

  beforeEach(() => {
    app = buildTestApp()
  })

  async function buyTicketFor(eventId: string) {
    const response = await app.request('/tickets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: SEEDED_USER_ID, eventId }),
    })
    return response.json()
  }

  it('returns 200 with the refunded ticket when the event has refunds enabled', async () => {
    const purchasedTicket = await buyTicketFor(REFUNDABLE_EVENT_ID)

    const response = await app.request(`/tickets/${purchasedTicket.id}/cancel`, { method: 'POST' })

    expect(response.status).toBe(200)
    const cancelledTicket = await response.json()
    expect(cancelledTicket.status).toBe('cancelled')
    expect(cancelledTicket.refundedAmountInCents).toBe(500)
  })

  it('returns 200 with no refund when the event has refunds disabled', async () => {
    const purchasedTicket = await buyTicketFor(SEEDED_EVENT_ID)

    const response = await app.request(`/tickets/${purchasedTicket.id}/cancel`, { method: 'POST' })

    expect(response.status).toBe(200)
    const cancelledTicket = await response.json()
    expect(cancelledTicket.refundedAmountInCents).toBe(0)
  })

  it('returns 404 when the ticket does not exist', async () => {
    const response = await app.request('/tickets/unknown-ticket/cancel', { method: 'POST' })

    expect(response.status).toBe(404)
  })

  it('returns 409 when the ticket is already cancelled', async () => {
    const purchasedTicket = await buyTicketFor(REFUNDABLE_EVENT_ID)
    await app.request(`/tickets/${purchasedTicket.id}/cancel`, { method: 'POST' })

    const secondCancelResponse = await app.request(`/tickets/${purchasedTicket.id}/cancel`, { method: 'POST' })

    expect(secondCancelResponse.status).toBe(409)
  })
})
