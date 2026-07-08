import { describe, it, expect, beforeEach } from 'vitest'
import { buyTicketRoute } from '../routes/buyTicket'
import { cancelTicketRoute } from '../routes/cancelTicket'
import { BuyTicketUseCase } from '../../../../domain/use-cases/ticket/BuyTicketUseCase'
import { CancelTicketUseCase } from '../../../../domain/use-cases/ticket/CancelTicketUseCase'
import { RefundIssuer } from '../../../../domain/use-cases/ticket/RefundIssuer'
import { OutboxDispatcher } from '../../../../domain/use-cases/ticket/OutboxDispatcher'
import { Event } from '../../../../domain/entities/Event'
import { User } from '../../../../domain/entities/User'
import { Ticket } from '../../../../domain/entities/Ticket'
import { Email } from '../../../../domain/value-objects/Email'
import { InMemoryEventRepository } from '../../../secondary/in-memory/InMemoryEventRepository'
import { InMemoryUserRepository } from '../../../secondary/in-memory/InMemoryUserRepository'
import { InMemoryTicketRepository } from '../../../secondary/in-memory/InMemoryTicketRepository'
import { InMemoryUnitOfWork } from '../../../secondary/in-memory/InMemoryUnitOfWork'
import { InMemoryRefundRepository } from '../../../secondary/in-memory/InMemoryRefundRepository'
import { InMemoryOutboxRepository } from '../../../secondary/in-memory/InMemoryOutboxRepository'

const FIXED_DATE = new Date('2026-01-05T00:00:00Z')
const fixedClock = { now: () => FIXED_DATE }

function makeSequentialIdGenerator(prefix: string) {
  let counter = 0
  return { generate: () => `${prefix}-${++counter}` }
}

function makeEvent(overrides: Partial<{ availableSeats: number; priceInCents: number; refundEnabled: boolean; refundPercentage: number }> = {}) {
  const { availableSeats = 50, priceInCents = 2000, refundEnabled = true, refundPercentage = 80 } = overrides
  return new Event('event-1', 'Concert', 'org-1', 100, availableSeats, new Date('2026-12-01'), priceInCents, refundEnabled, refundPercentage)
}

function makeUser(id = 'user-1', email = 'alice@example.com', name = 'Alice') {
  return new User(id, Email.create(email), name)
}

function buyRequest(body: unknown) {
  return new Request('http://localhost/api/tickets', { method: 'POST', body: JSON.stringify(body) })
}

describe('ticket routes', () => {
  let eventRepository: InMemoryEventRepository
  let userRepository: InMemoryUserRepository
  let ticketRepository: InMemoryTicketRepository
  let refundRepository: InMemoryRefundRepository
  let outboxRepository: InMemoryOutboxRepository
  let handleBuyTicket: ReturnType<typeof buyTicketRoute>
  let handleCancelTicket: ReturnType<typeof cancelTicketRoute>

  beforeEach(() => {
    eventRepository = new InMemoryEventRepository()
    userRepository = new InMemoryUserRepository()
    ticketRepository = new InMemoryTicketRepository()
    refundRepository = new InMemoryRefundRepository()
    outboxRepository = new InMemoryOutboxRepository()

    const unitOfWork = new InMemoryUnitOfWork(eventRepository, userRepository, ticketRepository)
    const buyTicket = new BuyTicketUseCase(unitOfWork, makeSequentialIdGenerator('ticket'), fixedClock)

    const refundIssuer = new RefundIssuer(ticketRepository, eventRepository, refundRepository, makeSequentialIdGenerator('refund'), fixedClock)
    const outboxDispatcher = new OutboxDispatcher(outboxRepository, refundIssuer)
    const cancelTicket = new CancelTicketUseCase(ticketRepository, outboxRepository, makeSequentialIdGenerator('outbox'), fixedClock, outboxDispatcher)

    handleBuyTicket = buyTicketRoute(buyTicket)
    handleCancelTicket = cancelTicketRoute(cancelTicket, refundRepository)
  })

  describe('buyTicketRoute', () => {
    it('returns 201 with the created ticket', async () => {
      eventRepository.seed(makeEvent())
      userRepository.seed(makeUser())

      const response = await handleBuyTicket(buyRequest({ userId: 'user-1', eventId: 'event-1' }))

      expect(response.status).toBe(201)
      const body = await response.json()
      expect(body.eventId).toBe('event-1')
      expect(body.userId).toBe('user-1')
      expect(body.status).toBe('active')
    })

    it('returns 400 when the body fails validation', async () => {
      const response = await handleBuyTicket(buyRequest({ userId: '' }))

      expect(response.status).toBe(400)
    })

    it('returns 404 when the event does not exist', async () => {
      userRepository.seed(makeUser())

      const response = await handleBuyTicket(buyRequest({ userId: 'user-1', eventId: 'unknown-event' }))

      expect(response.status).toBe(404)
    })

    it('returns 404 when the user does not exist', async () => {
      eventRepository.seed(makeEvent())

      const response = await handleBuyTicket(buyRequest({ userId: 'unknown-user', eventId: 'event-1' }))

      expect(response.status).toBe(404)
    })

    it('returns 409 when the event is full', async () => {
      eventRepository.seed(makeEvent({ availableSeats: 0 }))
      userRepository.seed(makeUser())

      const response = await handleBuyTicket(buyRequest({ userId: 'user-1', eventId: 'event-1' }))

      expect(response.status).toBe(409)
    })

    it('returns 409 when the user already has a ticket for the event', async () => {
      eventRepository.seed(makeEvent())
      userRepository.seed(makeUser())
      await handleBuyTicket(buyRequest({ userId: 'user-1', eventId: 'event-1' }))

      const response = await handleBuyTicket(buyRequest({ userId: 'user-1', eventId: 'event-1' }))

      expect(response.status).toBe(409)
    })
  })

  describe('cancelTicketRoute', () => {
    it('returns 200 with the cancelled ticket and refund details', async () => {
      eventRepository.seed(makeEvent())
      await ticketRepository.save(new Ticket('ticket-1', 'event-1', 'user-1', 'active', FIXED_DATE, 2000))

      const response = await handleCancelTicket(new Request('http://localhost/api/tickets/ticket-1/cancel', { method: 'POST' }), 'ticket-1')

      expect(response.status).toBe(200)
      const body = await response.json()
      expect(body.status).toBe('cancelled')
      expect(body.refundedAmountInCents).toBe(1600)
    })

    it('returns 404 when the ticket does not exist', async () => {
      const response = await handleCancelTicket(new Request('http://localhost/api/tickets/unknown/cancel', { method: 'POST' }), 'unknown')

      expect(response.status).toBe(404)
    })

    it('returns 409 when the ticket is already cancelled', async () => {
      await ticketRepository.save(new Ticket('ticket-1', 'event-1', 'user-1', 'cancelled', FIXED_DATE, 2000))

      const response = await handleCancelTicket(new Request('http://localhost/api/tickets/ticket-1/cancel', { method: 'POST' }), 'ticket-1')

      expect(response.status).toBe(409)
    })
  })
})
