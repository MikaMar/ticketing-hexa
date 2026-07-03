import { describe, it, expect, beforeEach } from 'vitest'
import { okAsync, type ResultAsync } from 'neverthrow'
import { CancelTicketUseCase } from '../CancelTicketUseCase'
import { RefundIssuer } from '../RefundIssuer'
import { OutboxDispatcher } from '../OutboxDispatcher'
import { Event } from '../../../entities/Event'
import { Ticket } from '../../../entities/Ticket'
import { Refund } from '../../../entities/Refund'
import type { EventRepository } from '../../../ports/repositories/EventRepository'
import type { TicketRepository } from '../../../ports/repositories/TicketRepository'
import type { RefundRepository } from '../../../ports/repositories/RefundRepository'
import type { OutboxRepository } from '../../../ports/repositories/OutboxRepository'
import type { OutboxMessage } from '../../../entities/OutboxMessage'
import type { RepositoryError } from '../../../errors/RepositoryError'
import { TicketNotFoundError } from '../../../errors/TicketNotFoundError'
import { TicketAlreadyCancelledError } from '../../../errors/TicketAlreadyCancelledError'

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

class InMemoryTicketRepository implements TicketRepository {
  private store = new Map<string, Ticket>()
  seed(ticket: Ticket) { this.store.set(ticket.id, ticket) }
  findById(id: string): ResultAsync<Ticket | null, RepositoryError> {
    return okAsync(this.store.get(id) ?? null)
  }
  findByEventIdAndUserId(eventId: string, userId: string): ResultAsync<Ticket | null, RepositoryError> {
    return okAsync([...this.store.values()].find(t => t.eventId === eventId && t.userId === userId) ?? null)
  }
  save(ticket: Ticket): ResultAsync<void, RepositoryError> {
    this.store.set(ticket.id, ticket)
    return okAsync(undefined)
  }
}

class InMemoryRefundRepository implements RefundRepository {
  private store: Refund[] = []
  save(refund: Refund): ResultAsync<void, RepositoryError> {
    this.store.push(refund)
    return okAsync(undefined)
  }
  findByTicketId(ticketId: string): ResultAsync<Refund | null, RepositoryError> {
    return okAsync(this.store.find(r => r.ticketId === ticketId) ?? null)
  }
}

class InMemoryOutboxRepository implements OutboxRepository {
  private store = new Map<string, OutboxMessage>()
  save(message: OutboxMessage): ResultAsync<void, RepositoryError> {
    this.store.set(message.id, message)
    return okAsync(undefined)
  }
  findUnprocessed(): ResultAsync<OutboxMessage[], RepositoryError> {
    return okAsync([...this.store.values()].filter(m => m.processedAt === null))
  }
  markProcessed(id: string): ResultAsync<void, RepositoryError> {
    const message = this.store.get(id)
    if (message) this.store.set(id, { ...message, processedAt: new Date() })
    return okAsync(undefined)
  }
}

// ── fixtures ─────────────────────────────────────────────────────────────────

const FIXED_DATE = new Date('2026-01-05T00:00:00Z')
const PURCHASED_AT = new Date('2026-01-01T00:00:00Z')
const fixedClock = { now: () => FIXED_DATE }
let outboxMessageCounter = 0
const fixedIdGenerator = { generate: () => `outbox-${++outboxMessageCounter}` }

function makeEvent(overrides: Partial<{ refundEnabled: boolean; refundPercentage: number }> = {}) {
  const { refundEnabled = true, refundPercentage = 80 } = overrides
  return new Event('event-1', 'Concert', 'org-1', 100, 50, new Date('2026-12-01'), 1000, refundEnabled, refundPercentage)
}

function makeTicket(overrides: Partial<{ id: string; status: 'active' | 'cancelled' }> = {}) {
  const { id = 'ticket-1', status = 'active' } = overrides
  return new Ticket(id, 'event-1', 'user-1', status, PURCHASED_AT, 1000)
}

// ── tests ────────────────────────────────────────────────────────────────────

describe('CancelTicketUseCase', () => {
  let eventRepository: InMemoryEventRepository
  let ticketRepository: InMemoryTicketRepository
  let refundRepository: InMemoryRefundRepository
  let outboxRepository: InMemoryOutboxRepository
  let cancelTicketUseCase: CancelTicketUseCase

  beforeEach(() => {
    outboxMessageCounter = 0
    eventRepository = new InMemoryEventRepository()
    ticketRepository = new InMemoryTicketRepository()
    refundRepository = new InMemoryRefundRepository()
    outboxRepository = new InMemoryOutboxRepository()

    const refundIssuer = new RefundIssuer(ticketRepository, eventRepository, refundRepository, fixedIdGenerator, fixedClock)
    const outboxDispatcher = new OutboxDispatcher(outboxRepository, refundIssuer)

    cancelTicketUseCase = new CancelTicketUseCase(ticketRepository, outboxRepository, fixedIdGenerator, fixedClock, outboxDispatcher)
  })

  it('marks the ticket as cancelled', async () => {
    eventRepository.seed(makeEvent())
    ticketRepository.seed(makeTicket())

    const result = await cancelTicketUseCase.execute({ ticketId: 'ticket-1' })

    const cancelledTicket = result._unsafeUnwrap()
    expect(cancelledTicket.status).toBe('cancelled')
    expect(cancelledTicket.cancelledAt).toEqual(FIXED_DATE)
  })

  it('persists the cancelled ticket', async () => {
    eventRepository.seed(makeEvent())
    ticketRepository.seed(makeTicket())

    await cancelTicketUseCase.execute({ ticketId: 'ticket-1' })

    const persistedTicketResult = await ticketRepository.findById('ticket-1')
    expect(persistedTicketResult._unsafeUnwrap()?.status).toBe('cancelled')
  })

  it('records a TicketCancelled outbox message', async () => {
    eventRepository.seed(makeEvent())
    ticketRepository.seed(makeTicket())

    await cancelTicketUseCase.execute({ ticketId: 'ticket-1' })

    // the inline dispatch already processed it, so it should no longer be pending
    const pendingResult = await outboxRepository.findUnprocessed()
    expect(pendingResult._unsafeUnwrap()).toHaveLength(0)
  })

  it('triggers refund issuance via the outbox dispatcher, reflecting the event refund policy', async () => {
    eventRepository.seed(makeEvent({ refundEnabled: true, refundPercentage: 80 }))
    ticketRepository.seed(makeTicket())

    await cancelTicketUseCase.execute({ ticketId: 'ticket-1' })

    const refundResult = await refundRepository.findByTicketId('ticket-1')
    expect(refundResult._unsafeUnwrap()?.amountInCents).toBe(800)
  })

  it('cancels the ticket even when the outbox dispatch fails to produce a refund', async () => {
    // no event seeded => RefundIssuer will fail when the dispatcher processes the message
    ticketRepository.seed(makeTicket())

    const result = await cancelTicketUseCase.execute({ ticketId: 'ticket-1' })

    expect(result._unsafeUnwrap().status).toBe('cancelled')

    const refundResult = await refundRepository.findByTicketId('ticket-1')
    expect(refundResult._unsafeUnwrap()).toBeNull()

    const pendingResult = await outboxRepository.findUnprocessed()
    expect(pendingResult._unsafeUnwrap()).toHaveLength(1)
  })

  it('returns an error result with TicketNotFoundError when the ticket does not exist', async () => {
    const result = await cancelTicketUseCase.execute({ ticketId: 'unknown-ticket' })

    expect(result._unsafeUnwrapErr()).toBeInstanceOf(TicketNotFoundError)
  })

  it('returns an error result with TicketAlreadyCancelledError when the ticket is already cancelled', async () => {
    ticketRepository.seed(makeTicket({ status: 'cancelled' }))

    const result = await cancelTicketUseCase.execute({ ticketId: 'ticket-1' })

    expect(result._unsafeUnwrapErr()).toBeInstanceOf(TicketAlreadyCancelledError)
  })
})
