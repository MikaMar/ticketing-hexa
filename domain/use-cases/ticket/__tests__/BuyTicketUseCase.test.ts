import { describe, it, expect, beforeEach } from 'vitest'
import { okAsync, type ResultAsync } from 'neverthrow'
import { BuyTicketUseCase } from '../BuyTicketUseCase'
import { Event } from '../../../entities/Event'
import { User } from '../../../entities/User'
import { Email } from '../../../value-objects/Email'
import { Ticket } from '../../../entities/Ticket'
import type { EventRepository } from '../../../ports/repositories/EventRepository'
import type { UserRepository } from '../../../ports/repositories/UserRepository'
import type { TicketRepository } from '../../../ports/repositories/TicketRepository'
import type { RepositoryError } from '../../../errors/RepositoryError'
import { EventNotFoundError } from '../../../errors/EventNotFoundError'
import { UserNotFoundError } from '../../../errors/UserNotFoundError'
import { EventFullError } from '../../../errors/EventFullError'
import { TicketAlreadyPurchasedError } from '../../../errors/TicketAlreadyPurchasedError'

// ── in-memory stubs ──────────────────────────────────────────────────────────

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

class InMemoryUserRepository implements UserRepository {
  private store = new Map<string, User>()
  seed(user: User) { this.store.set(user.id, user) }
  findById(id: string): ResultAsync<User | null, RepositoryError> {
    return okAsync(this.store.get(id) ?? null)
  }
}

class InMemoryTicketRepository implements TicketRepository {
  private store: Ticket[] = []
  findById(id: string): ResultAsync<Ticket | null, RepositoryError> {
    return okAsync(this.store.find(ticket => ticket.id === id) ?? null)
  }
  findByEventIdAndUserId(eventId: string, userId: string): ResultAsync<Ticket | null, RepositoryError> {
    return okAsync(this.store.find(ticket => ticket.eventId === eventId && ticket.userId === userId) ?? null)
  }
  save(ticket: Ticket): ResultAsync<void, RepositoryError> {
    this.store.push(ticket)
    return okAsync(undefined)
  }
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

    const result = await buyTicketUseCase.execute({ userId: 'user-1', eventId: 'event-1' })

    const createdTicket = result._unsafeUnwrap()
    expect(createdTicket.id).toBe(FIXED_TICKET_ID)
    expect(createdTicket.eventId).toBe('event-1')
    expect(createdTicket.userId).toBe('user-1')
    expect(createdTicket.status).toBe('active')
    expect(createdTicket.purchasedAt).toEqual(FIXED_DATE)
  })

  it('captures the event price as pricePaidInCents and defaults fees and rebate to zero', async () => {
    eventRepository.seed(makeEvent(50, 2500))
    userRepository.seed(makeUser())

    const result = await buyTicketUseCase.execute({ userId: 'user-1', eventId: 'event-1' })

    const createdTicket = result._unsafeUnwrap()
    expect(createdTicket.pricePaidInCents).toBe(2500)
    expect(createdTicket.feesInCents).toBe(0)
    expect(createdTicket.rebateAmountInCents).toBe(0)
    expect(createdTicket.rebateBeneficiary).toBeNull()
  })

  it('captures fees and rebate details from the command when provided', async () => {
    eventRepository.seed(makeEvent(50, 2500))
    userRepository.seed(makeUser())

    const result = await buyTicketUseCase.execute({
      userId: 'user-1',
      eventId: 'event-1',
      feesInCents: 300,
      rebateAmountInCents: 100,
      rebateBeneficiary: 'user',
    })

    const createdTicket = result._unsafeUnwrap()
    expect(createdTicket.feesInCents).toBe(300)
    expect(createdTicket.rebateAmountInCents).toBe(100)
    expect(createdTicket.rebateBeneficiary).toBe('user')
  })

  it('decrements available seats after purchase', async () => {
    const eventWithSeats = makeEvent(10)
    eventRepository.seed(eventWithSeats)
    userRepository.seed(makeUser())

    await buyTicketUseCase.execute({ userId: 'user-1', eventId: 'event-1' })

    const updatedEventResult = await eventRepository.findById('event-1')
    expect(updatedEventResult._unsafeUnwrap()?.availableSeats).toBe(9)
  })

  it('returns an error result with EventNotFoundError when event does not exist', async () => {
    userRepository.seed(makeUser())

    const result = await buyTicketUseCase.execute({ userId: 'user-1', eventId: 'unknown-event' })

    expect(result._unsafeUnwrapErr()).toBeInstanceOf(EventNotFoundError)
  })

  it('returns an error result with UserNotFoundError when user does not exist', async () => {
    eventRepository.seed(makeEvent())

    const result = await buyTicketUseCase.execute({ userId: 'unknown-user', eventId: 'event-1' })

    expect(result._unsafeUnwrapErr()).toBeInstanceOf(UserNotFoundError)
  })

  it('returns an error result with EventFullError when no seats are available', async () => {
    eventRepository.seed(makeEvent(0))
    userRepository.seed(makeUser())

    const result = await buyTicketUseCase.execute({ userId: 'user-1', eventId: 'event-1' })

    expect(result._unsafeUnwrapErr()).toBeInstanceOf(EventFullError)
  })

  it('returns an error result with TicketAlreadyPurchasedError when user already has a ticket for this event', async () => {
    eventRepository.seed(makeEvent())
    userRepository.seed(makeUser())

    await buyTicketUseCase.execute({ userId: 'user-1', eventId: 'event-1' })

    const result = await buyTicketUseCase.execute({ userId: 'user-1', eventId: 'event-1' })

    expect(result._unsafeUnwrapErr()).toBeInstanceOf(TicketAlreadyPurchasedError)
  })
})
