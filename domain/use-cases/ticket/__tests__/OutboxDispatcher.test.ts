import { describe, it, expect, beforeEach } from 'vitest'
import { OutboxDispatcher } from '../OutboxDispatcher'
import { RefundIssuer } from '../RefundIssuer'
import { Event } from '../../../entities/Event'
import { Ticket } from '../../../entities/Ticket'
import { Refund } from '../../../entities/Refund'
import type { EventRepository } from '../../../ports/EventRepository'
import type { TicketRepository } from '../../../ports/TicketRepository'
import type { RefundRepository } from '../../../ports/RefundRepository'
import type { OutboxRepository } from '../../../ports/OutboxRepository'
import type { OutboxMessage } from '../../../entities/OutboxMessage'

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

class InMemoryRefundRepository implements RefundRepository {
  private store: Refund[] = []
  async save(refund: Refund) { this.store.push(refund) }
  async findByTicketId(ticketId: string) { return this.store.find(r => r.ticketId === ticketId) ?? null }
}

class InMemoryOutboxRepository implements OutboxRepository {
  private store = new Map<string, OutboxMessage>()
  seed(message: OutboxMessage) { this.store.set(message.id, message) }
  async save(message: OutboxMessage) { this.store.set(message.id, message) }
  async findUnprocessed() { return [...this.store.values()].filter(m => m.processedAt === null) }
  async markProcessed(id: string) {
    const message = this.store.get(id)
    if (message) this.store.set(id, { ...message, processedAt: new Date() })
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

    const refund = await refundRepository.findByTicketId('ticket-1')
    expect(refund?.amountInCents).toBe(800)

    const stillPending = await outboxRepository.findUnprocessed()
    expect(stillPending).toHaveLength(0)
  })

  it('ignores messages that are already processed', async () => {
    eventRepository.seed(makeEvent())
    ticketRepository.seed(makeTicket())
    outboxRepository.seed(makeMessage({ processedAt: FIXED_DATE }))

    await dispatcher.processPending()

    const refund = await refundRepository.findByTicketId('ticket-1')
    expect(refund).toBeNull()
  })

  it('leaves a message unprocessed for retry when refund issuance fails', async () => {
    eventRepository.seed(makeEvent())
    outboxRepository.seed(makeMessage())
    // ticket not seeded => RefundIssuer will throw TicketNotFoundError

    await dispatcher.processPending()

    const stillPending = await outboxRepository.findUnprocessed()
    expect(stillPending).toHaveLength(1)
  })

  it('processes multiple pending messages independently', async () => {
    eventRepository.seed(makeEvent())
    ticketRepository.seed(makeTicket())
    ticketRepository.seed(new Ticket('ticket-2', 'event-1', 'user-2', 'active', PURCHASED_AT, 1000))
    outboxRepository.seed(makeMessage({ id: 'outbox-1', payload: { ticketId: 'ticket-1', occurredAt: FIXED_DATE } }))
    outboxRepository.seed(makeMessage({ id: 'outbox-2', payload: { ticketId: 'ticket-2', occurredAt: FIXED_DATE } }))

    await dispatcher.processPending()

    expect(await refundRepository.findByTicketId('ticket-1')).not.toBeNull()
    expect(await refundRepository.findByTicketId('ticket-2')).not.toBeNull()
  })
})
