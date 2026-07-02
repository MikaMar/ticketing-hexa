import { describe, it, expect, beforeEach } from 'vitest'
import { CancelTicketUseCase } from '../CancelTicketUseCase'
import { Event } from '../../entities/Event'
import { Ticket } from '../../entities/Ticket'
import type { EventRepository } from '../../ports/EventRepository'
import type { TicketRepository } from '../../ports/TicketRepository'
import { TicketNotFoundError } from '../../errors/TicketNotFoundError'
import { EventNotFoundError } from '../../errors/EventNotFoundError'
import { TicketAlreadyCancelledError } from '../../errors/TicketAlreadyCancelledError'

// ── in-memory stubs ──────────────────────────────────────────────────────────

class InMemoryEventRepository implements EventRepository {
  private store = new Map<string, Event>()
  seed(event: Event) { this.store.set(event.id, event) }
  async findById(id: string) { return this.store.get(id) ?? null }
  async save(event: Event) { this.store.set(event.id, event) }
}

class InMemoryTicketRepository implements TicketRepository {
  private store = new Map<string, Ticket>()
  seed(ticket: Ticket) { this.store.set(ticket.id, ticket) }
  async findById(id: string) { return this.store.get(id) ?? null }
  async findByEventIdAndUserId(eventId: string, userId: string) {
    return [...this.store.values()].find(t => t.eventId === eventId && t.userId === userId) ?? null
  }
  async save(ticket: Ticket) { this.store.set(ticket.id, ticket) }
}

// ── fixtures ─────────────────────────────────────────────────────────────────

const FIXED_DATE = new Date('2026-01-05T00:00:00Z')
const PURCHASED_AT = new Date('2026-01-01T00:00:00Z')
const fixedClock = { now: () => FIXED_DATE }

function makeEvent(overrides: Partial<{ refundEnabled: boolean; refundPercentage: number }> = {}) {
  const { refundEnabled = true, refundPercentage = 80 } = overrides
  return new Event('event-1', 'Concert', 'org-1', 100, 50, new Date('2026-12-01'), 1000, refundEnabled, refundPercentage)
}

function makeTicket(overrides: Partial<{
  id: string
  status: 'active' | 'cancelled'
  pricePaidInCents: number
  feesInCents: number
  rebateAmountInCents: number
  rebateBeneficiary: 'organizer' | 'user' | null
}> = {}) {
  const {
    id = 'ticket-1',
    status = 'active',
    pricePaidInCents = 1000,
    feesInCents = 0,
    rebateAmountInCents = 0,
    rebateBeneficiary = null,
  } = overrides

  return new Ticket(id, 'event-1', 'user-1', status, PURCHASED_AT, pricePaidInCents, feesInCents, rebateAmountInCents, rebateBeneficiary)
}

// ── tests ────────────────────────────────────────────────────────────────────

describe('CancelTicketUseCase', () => {
  let eventRepository: InMemoryEventRepository
  let ticketRepository: InMemoryTicketRepository
  let cancelTicketUseCase: CancelTicketUseCase

  beforeEach(() => {
    eventRepository = new InMemoryEventRepository()
    ticketRepository = new InMemoryTicketRepository()
    cancelTicketUseCase = new CancelTicketUseCase(ticketRepository, eventRepository, fixedClock)
  })

  it('marks the ticket as cancelled', async () => {
    eventRepository.seed(makeEvent())
    ticketRepository.seed(makeTicket())

    const cancelledTicket = await cancelTicketUseCase.execute({ ticketId: 'ticket-1' })

    expect(cancelledTicket.status).toBe('cancelled')
    expect(cancelledTicket.cancelledAt).toEqual(FIXED_DATE)
  })

  it('refunds pricePaidInCents times the event refundPercentage when refunds are enabled', async () => {
    eventRepository.seed(makeEvent({ refundEnabled: true, refundPercentage: 80 }))
    ticketRepository.seed(makeTicket({ pricePaidInCents: 1000 }))

    const cancelledTicket = await cancelTicketUseCase.execute({ ticketId: 'ticket-1' })

    expect(cancelledTicket.refundedAmountInCents).toBe(800)
  })

  it('refunds nothing when the event has refunds disabled', async () => {
    eventRepository.seed(makeEvent({ refundEnabled: false, refundPercentage: 80 }))
    ticketRepository.seed(makeTicket({ pricePaidInCents: 1000 }))

    const cancelledTicket = await cancelTicketUseCase.execute({ ticketId: 'ticket-1' })

    expect(cancelledTicket.refundedAmountInCents).toBe(0)
  })

  it('rounds the refunded amount to the nearest cent', async () => {
    eventRepository.seed(makeEvent({ refundEnabled: true, refundPercentage: 33 }))
    ticketRepository.seed(makeTicket({ pricePaidInCents: 1001 }))

    const cancelledTicket = await cancelTicketUseCase.execute({ ticketId: 'ticket-1' })

    expect(cancelledTicket.refundedAmountInCents).toBe(330)
  })

  it('reclaims a user-side rebate by deducting it from the refund', async () => {
    eventRepository.seed(makeEvent({ refundEnabled: true, refundPercentage: 100 }))
    ticketRepository.seed(makeTicket({
      pricePaidInCents: 1000, feesInCents: 200, rebateAmountInCents: 150, rebateBeneficiary: 'user',
    }))

    const cancelledTicket = await cancelTicketUseCase.execute({ ticketId: 'ticket-1' })

    expect(cancelledTicket.refundedAmountInCents).toBe(850)
    expect(cancelledTicket.rebateReclaimedAmountInCents).toBe(150)
  })

  it('never lets a reclaimed user rebate push the refund below zero', async () => {
    eventRepository.seed(makeEvent({ refundEnabled: true, refundPercentage: 10 }))
    ticketRepository.seed(makeTicket({
      pricePaidInCents: 1000, feesInCents: 200, rebateAmountInCents: 150, rebateBeneficiary: 'user',
    }))

    const cancelledTicket = await cancelTicketUseCase.execute({ ticketId: 'ticket-1' })

    expect(cancelledTicket.refundedAmountInCents).toBe(0)
  })

  it('records an organizer-side rebate as reclaimed without touching the user refund', async () => {
    eventRepository.seed(makeEvent({ refundEnabled: true, refundPercentage: 100 }))
    ticketRepository.seed(makeTicket({
      pricePaidInCents: 1000, feesInCents: 200, rebateAmountInCents: 150, rebateBeneficiary: 'organizer',
    }))

    const cancelledTicket = await cancelTicketUseCase.execute({ ticketId: 'ticket-1' })

    expect(cancelledTicket.refundedAmountInCents).toBe(1000)
    expect(cancelledTicket.rebateReclaimedAmountInCents).toBe(150)
  })

  it('persists the cancelled ticket', async () => {
    eventRepository.seed(makeEvent())
    ticketRepository.seed(makeTicket())

    await cancelTicketUseCase.execute({ ticketId: 'ticket-1' })

    const persistedTicket = await ticketRepository.findById('ticket-1')
    expect(persistedTicket?.status).toBe('cancelled')
  })

  it('throws TicketNotFoundError when the ticket does not exist', async () => {
    await expect(cancelTicketUseCase.execute({ ticketId: 'unknown-ticket' }))
      .rejects.toThrow(TicketNotFoundError)
  })

  it('throws EventNotFoundError when the ticket references an event that no longer exists', async () => {
    ticketRepository.seed(makeTicket())

    await expect(cancelTicketUseCase.execute({ ticketId: 'ticket-1' }))
      .rejects.toThrow(EventNotFoundError)
  })

  it('throws TicketAlreadyCancelledError when the ticket is already cancelled', async () => {
    eventRepository.seed(makeEvent())
    ticketRepository.seed(makeTicket({ status: 'cancelled' }))

    await expect(cancelTicketUseCase.execute({ ticketId: 'ticket-1' }))
      .rejects.toThrow(TicketAlreadyCancelledError)
  })
})
