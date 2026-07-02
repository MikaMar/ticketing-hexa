import { describe, it, expect, beforeEach } from 'vitest'
import { BuyTicketUseCase } from '../BuyTicketUseCase'
import { Event } from '../../../entities/Event'
import { User } from '../../../entities/User'
import { Email } from '../../../value-objects/Email'
import { Ticket } from '../../../entities/Ticket'
import type { EventRepository } from '../../../ports/EventRepository'
import type { UserRepository } from '../../../ports/UserRepository'
import type { TicketRepository } from '../../../ports/TicketRepository'
import { EventNotFoundError } from '../../../errors/EventNotFoundError'
import { UserNotFoundError } from '../../../errors/UserNotFoundError'
import { EventFullError } from '../../../errors/EventFullError'
import { TicketAlreadyPurchasedError } from '../../../errors/TicketAlreadyPurchasedError'

// ── in-memory stubs ──────────────────────────────────────────────────────────

class InMemoryEventRepository implements EventRepository {
  private store = new Map<string, Event>()
  seed(event: Event) { this.store.set(event.id, event) }
  async findById(id: string) { return this.store.get(id) ?? null }
  async save(event: Event) { this.store.set(event.id, event) }
}

class InMemoryUserRepository implements UserRepository {
  private store = new Map<string, User>()
  seed(user: User) { this.store.set(user.id, user) }
  async findById(id: string) { return this.store.get(id) ?? null }
}

class InMemoryTicketRepository implements TicketRepository {
  private store: Ticket[] = []
  async findById(id: string) {
    return this.store.find(ticket => ticket.id === id) ?? null
  }
  async findByEventIdAndUserId(eventId: string, userId: string) {
    return this.store.find(ticket => ticket.eventId === eventId && ticket.userId === userId) ?? null
  }
  async save(ticket: Ticket) { this.store.push(ticket) }
}

// ── fixtures ─────────────────────────────────────────────────────────────────

const FIXED_DATE = new Date('2026-01-01T00:00:00Z')
const FIXED_TICKET_ID = 'ticket-id-1'

const fixedClock = { now: () => FIXED_DATE }
const fixedIdGenerator = { generate: () => FIXED_TICKET_ID }

function makeEvent(availableSeats = 50, priceInCents = 1000) {
  return new Event('event-1', 'Concert', 'org-1', 100, availableSeats, new Date('2026-12-01'), priceInCents)
}

function makeUser() {
  return new User('user-1', Email.create('alice@example.com'), 'Alice')
}

// ── tests ────────────────────────────────────────────────────────────────────

describe('BuyTicketUseCase', () => {
  let eventRepository: InMemoryEventRepository
  let userRepository: InMemoryUserRepository
  let ticketRepository: InMemoryTicketRepository
  let buyTicketUseCase: BuyTicketUseCase

  beforeEach(() => {
    eventRepository = new InMemoryEventRepository()
    userRepository = new InMemoryUserRepository()
    ticketRepository = new InMemoryTicketRepository()
    buyTicketUseCase = new BuyTicketUseCase(
      eventRepository,
      userRepository,
      ticketRepository,
      fixedIdGenerator,
      fixedClock,
    )
  })

  it('creates a ticket when event and user exist', async () => {
    eventRepository.seed(makeEvent())
    userRepository.seed(makeUser())

    const createdTicket = await buyTicketUseCase.execute({ userId: 'user-1', eventId: 'event-1' })

    expect(createdTicket.id).toBe(FIXED_TICKET_ID)
    expect(createdTicket.eventId).toBe('event-1')
    expect(createdTicket.userId).toBe('user-1')
    expect(createdTicket.status).toBe('active')
    expect(createdTicket.purchasedAt).toEqual(FIXED_DATE)
  })

  it('captures the event price as pricePaidInCents and defaults fees and rebate to zero', async () => {
    eventRepository.seed(makeEvent(50, 2500))
    userRepository.seed(makeUser())

    const createdTicket = await buyTicketUseCase.execute({ userId: 'user-1', eventId: 'event-1' })

    expect(createdTicket.pricePaidInCents).toBe(2500)
    expect(createdTicket.feesInCents).toBe(0)
    expect(createdTicket.rebateAmountInCents).toBe(0)
    expect(createdTicket.rebateBeneficiary).toBeNull()
  })

  it('captures fees and rebate details from the command when provided', async () => {
    eventRepository.seed(makeEvent(50, 2500))
    userRepository.seed(makeUser())

    const createdTicket = await buyTicketUseCase.execute({
      userId: 'user-1',
      eventId: 'event-1',
      feesInCents: 300,
      rebateAmountInCents: 100,
      rebateBeneficiary: 'user',
    })

    expect(createdTicket.feesInCents).toBe(300)
    expect(createdTicket.rebateAmountInCents).toBe(100)
    expect(createdTicket.rebateBeneficiary).toBe('user')
  })

  it('decrements available seats after purchase', async () => {
    const eventWithSeats = makeEvent(10)
    eventRepository.seed(eventWithSeats)
    userRepository.seed(makeUser())

    await buyTicketUseCase.execute({ userId: 'user-1', eventId: 'event-1' })

    const updatedEvent = await eventRepository.findById('event-1')
    expect(updatedEvent?.availableSeats).toBe(9)
  })

  it('throws EventNotFoundError when event does not exist', async () => {
    userRepository.seed(makeUser())

    await expect(buyTicketUseCase.execute({ userId: 'user-1', eventId: 'unknown-event' }))
      .rejects.toThrow(EventNotFoundError)
  })

  it('throws UserNotFoundError when user does not exist', async () => {
    eventRepository.seed(makeEvent())

    await expect(buyTicketUseCase.execute({ userId: 'unknown-user', eventId: 'event-1' }))
      .rejects.toThrow(UserNotFoundError)
  })

  it('throws EventFullError when no seats are available', async () => {
    eventRepository.seed(makeEvent(0))
    userRepository.seed(makeUser())

    await expect(buyTicketUseCase.execute({ userId: 'user-1', eventId: 'event-1' }))
      .rejects.toThrow(EventFullError)
  })

  it('throws TicketAlreadyPurchasedError when user already has a ticket for this event', async () => {
    eventRepository.seed(makeEvent())
    userRepository.seed(makeUser())

    await buyTicketUseCase.execute({ userId: 'user-1', eventId: 'event-1' })

    await expect(buyTicketUseCase.execute({ userId: 'user-1', eventId: 'event-1' }))
      .rejects.toThrow(TicketAlreadyPurchasedError)
  })
})
