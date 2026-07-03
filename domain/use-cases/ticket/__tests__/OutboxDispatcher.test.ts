import { describe, it, expect, beforeEach } from 'vitest'
import { okAsync, type ResultAsync } from 'neverthrow'
import { OutboxDispatcher } from '../OutboxDispatcher'
import { RefundIssuer } from '../RefundIssuer'
import { Event } from '../../../entities/Event'
import { Ticket } from '../../../entities/Ticket'
import { Refund } from '../../../entities/Refund'
import type { EventRepository } from '../../../ports/repositories/EventRepository'
import type { TicketRepository } from '../../../ports/repositories/TicketRepository'
import type { RefundRepository } from '../../../ports/repositories/RefundRepository'
import type { OutboxRepository } from '../../../ports/repositories/OutboxRepository'
import type { OutboxMessage } from '../../../entities/OutboxMessage'
import type { RepositoryError } from '../../../errors/RepositoryError'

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
  seed(message: OutboxMessage) { this.store.set(message.id, message) }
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
const fixedIdGenerator = { generate: () => 'refund-id-1' }

function makeEvent() {
  return new Event('event-1', 'Concert', 'org-1', 100, 50, new Date('2026-12-01'), 1000, true, 80)
}

function makeTicket() {
  return new Ticket('ticket-1', 'event-1', 'user-1', 'active', PURCHASED_AT, 1000)
}

function makeMessage(overrides: Partial<OutboxMessage> = {}): OutboxMessage {
  return {
    id: 'outbox-1',
    eventType: 'TicketCancelled',
    payload: { ticketId: 'ticket-1', occurredAt: FIXED_DATE },
    createdAt: FIXED_DATE,
    processedAt: null,
    ...overrides,
  }
}

// ── tests ────────────────────────────────────────────────────────────────────

describe('OutboxDispatcher', () => {
  let eventRepository: InMemoryEventRepository
  let ticketRepository: InMemoryTicketRepository
  let refundRepository: InMemoryRefundRepository
  let outboxRepository: InMemoryOutboxRepository
  let dispatcher: OutboxDispatcher

  beforeEach(() => {
    eventRepository = new InMemoryEventRepository()
    ticketRepository = new InMemoryTicketRepository()
    refundRepository = new InMemoryRefundRepository()
    outboxRepository = new InMemoryOutboxRepository()
    const refundIssuer = new RefundIssuer(ticketRepository, eventRepository, refundRepository, fixedIdGenerator, fixedClock)
    dispatcher = new OutboxDispatcher(outboxRepository, refundIssuer)
  })

  it('issues a refund for a pending TicketCancelled message and marks it processed', async () => {
    eventRepository.seed(makeEvent())
    ticketRepository.seed(makeTicket())
    outboxRepository.seed(makeMessage())

    await dispatcher.processPending()

    const refundResult = await refundRepository.findByTicketId('ticket-1')
    expect(refundResult._unsafeUnwrap()?.amountInCents).toBe(800)

    const stillPendingResult = await outboxRepository.findUnprocessed()
    expect(stillPendingResult._unsafeUnwrap()).toHaveLength(0)
  })

  it('ignores messages that are already processed', async () => {
    eventRepository.seed(makeEvent())
    ticketRepository.seed(makeTicket())
    outboxRepository.seed(makeMessage({ processedAt: FIXED_DATE }))

    await dispatcher.processPending()

    const refundResult = await refundRepository.findByTicketId('ticket-1')
    expect(refundResult._unsafeUnwrap()).toBeNull()
  })

  it('leaves a message unprocessed for retry when refund issuance fails', async () => {
    eventRepository.seed(makeEvent())
    outboxRepository.seed(makeMessage())
    // ticket not seeded => RefundIssuer will return an error result

    await dispatcher.processPending()

    const stillPendingResult = await outboxRepository.findUnprocessed()
    expect(stillPendingResult._unsafeUnwrap()).toHaveLength(1)
  })

  it('processes multiple pending messages independently', async () => {
    eventRepository.seed(makeEvent())
    ticketRepository.seed(makeTicket())
    ticketRepository.seed(new Ticket('ticket-2', 'event-1', 'user-2', 'active', PURCHASED_AT, 1000))
    outboxRepository.seed(makeMessage({ id: 'outbox-1', payload: { ticketId: 'ticket-1', occurredAt: FIXED_DATE } }))
    outboxRepository.seed(makeMessage({ id: 'outbox-2', payload: { ticketId: 'ticket-2', occurredAt: FIXED_DATE } }))

    await dispatcher.processPending()

    expect((await refundRepository.findByTicketId('ticket-1'))._unsafeUnwrap()).not.toBeNull()
    expect((await refundRepository.findByTicketId('ticket-2'))._unsafeUnwrap()).not.toBeNull()
  })
})
