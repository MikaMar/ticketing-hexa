import { describe, it, expect, beforeEach } from 'vitest'
import { okAsync } from 'neverthrow'
import { makeCancelTicketUseCase } from '../CancelTicketUseCase_FDDD'
import { makeOutboxDispatcher } from '../OutboxDispatcher_FDDD'
import { makeRefundIssuer } from '../RefundIssuer_FDDD'
import { createTicket, type Ticket_FDDD } from '../../../entities/Ticket_FDDD'
import type { Refund_FDDD } from '../../../entities/Refund_FDDD'
import { Event } from '../../../entities/Event'
import type { OutboxMessage } from '../../../events/OutboxMessage'
import { TicketNotFoundError } from '../../../errors/TicketNotFoundError'
import { TicketAlreadyCancelledError } from '../../../errors/TicketAlreadyCancelledError'

// ── in-memory "adapters" as plain closures over a Map, returning object
// literals - no class, no `implements SomePort`. Compare with the
// InMemory*Repository classes used by CancelTicketUseCase.test.ts. ────────

function makeTicketStore() {
  const store = new Map<string, Ticket_FDDD>()
  return {
    seed: (ticket: Ticket_FDDD) => store.set(ticket.id, ticket),
    findById: (id: string) => okAsync(store.get(id) ?? null),
    save: (ticket: Ticket_FDDD) => { store.set(ticket.id, ticket); return okAsync(undefined) },
  }
}

function makeEventStore() {
  const store = new Map<string, Event>()
  return {
    seed: (event: Event) => store.set(event.id, event),
    findById: (id: string) => okAsync(store.get(id) ?? null),
  }
}

function makeRefundStore() {
  const store: Refund_FDDD[] = []
  return {
    save: (refund: Refund_FDDD) => { store.push(refund); return okAsync(undefined) },
    findByTicketId: (ticketId: string) => okAsync(store.find(r => r.ticketId === ticketId) ?? null),
  }
}

function makeOutboxStore() {
  const store = new Map<string, OutboxMessage>()
  return {
    save: (message: OutboxMessage) => { store.set(message.id, message); return okAsync(undefined) },
    findUnprocessed: () => okAsync([...store.values()].filter(m => m.processedAt === null)),
    markProcessed: (id: string) => {
      const message = store.get(id)
      if (message) store.set(id, { ...message, processedAt: new Date() })
      return okAsync(undefined)
    },
  }
}

// ── fixtures ─────────────────────────────────────────────────────────────

const FIXED_DATE = new Date('2026-01-05T00:00:00Z')
const PURCHASED_AT = new Date('2026-01-01T00:00:00Z')
const clock = { now: () => FIXED_DATE }
let idCounter = 0
const idGenerator = { generate: () => `id-${++idCounter}` }

function makeEvent(overrides: Partial<{ refundEnabled: boolean; refundPercentage: number }> = {}) {
  const { refundEnabled = true, refundPercentage = 80 } = overrides
  return new Event('event-1', 'Concert', 'org-1', 100, 50, new Date('2026-12-01'), 1000, refundEnabled, refundPercentage)
}

function makeTicket(id = 'ticket-1') {
  return createTicket({ id, eventId: 'event-1', userId: 'user-1', purchasedAt: PURCHASED_AT, pricePaidInCents: 1000 })._unsafeUnwrap()
}

// ── tests ────────────────────────────────────────────────────────────────

describe('CancelTicketUseCase_FDDD (functional-DDD alternative to CancelTicketUseCase)', () => {
  let ticketStore: ReturnType<typeof makeTicketStore>
  let eventStore: ReturnType<typeof makeEventStore>
  let refundStore: ReturnType<typeof makeRefundStore>
  let outboxStore: ReturnType<typeof makeOutboxStore>
  let cancelTicketUseCase: ReturnType<typeof makeCancelTicketUseCase>

  beforeEach(() => {
    idCounter = 0
    ticketStore = makeTicketStore()
    eventStore = makeEventStore()
    refundStore = makeRefundStore()
    outboxStore = makeOutboxStore()

    const refundIssuer = makeRefundIssuer({
      findTicketById: ticketStore.findById,
      findEventById: eventStore.findById,
      saveRefund: refundStore.save,
      idGenerator,
      clock,
    })
    const outboxDispatcher = makeOutboxDispatcher({
      findUnprocessedMessages: outboxStore.findUnprocessed,
      markMessageProcessed: outboxStore.markProcessed,
      refundIssuer,
    })

    cancelTicketUseCase = makeCancelTicketUseCase({
      findTicketById: ticketStore.findById,
      saveTicket: ticketStore.save,
      saveOutboxMessage: outboxStore.save,
      idGenerator,
      clock,
      outboxDispatcher,
    })
  })

  it('marks the ticket as cancelled, returning a new value rather than mutating', async () => {
    eventStore.seed(makeEvent())
    const originalTicket = makeTicket()
    ticketStore.seed(originalTicket)

    const result = await cancelTicketUseCase.execute({ ticketId: 'ticket-1' })

    const cancelledTicket = result._unsafeUnwrap()
    expect(cancelledTicket.status).toBe('cancelled')
    expect(cancelledTicket.cancelledAt).toEqual(FIXED_DATE)
    expect(originalTicket.status).toBe('active') // the original value is untouched
  })

  it('persists the cancelled ticket', async () => {
    eventStore.seed(makeEvent())
    ticketStore.seed(makeTicket())

    await cancelTicketUseCase.execute({ ticketId: 'ticket-1' })

    const persistedResult = await ticketStore.findById('ticket-1')
    expect(persistedResult._unsafeUnwrap()?.status).toBe('cancelled')
  })

  it('triggers refund issuance via the outbox dispatcher, reflecting the event refund policy', async () => {
    eventStore.seed(makeEvent({ refundEnabled: true, refundPercentage: 80 }))
    ticketStore.seed(makeTicket())

    await cancelTicketUseCase.execute({ ticketId: 'ticket-1' })

    const refundResult = await refundStore.findByTicketId('ticket-1')
    expect(refundResult._unsafeUnwrap()?.amountInCents).toBe(800)
  })

  it('cancels the ticket even when the outbox dispatch fails to produce a refund', async () => {
    // no event seeded => RefundIssuer will fail when the dispatcher processes the message
    ticketStore.seed(makeTicket())

    const result = await cancelTicketUseCase.execute({ ticketId: 'ticket-1' })

    expect(result._unsafeUnwrap().status).toBe('cancelled')
    expect((await refundStore.findByTicketId('ticket-1'))._unsafeUnwrap()).toBeNull()
    expect((await outboxStore.findUnprocessed())._unsafeUnwrap()).toHaveLength(1)
  })

  it('returns an error result with TicketNotFoundError when the ticket does not exist', async () => {
    const result = await cancelTicketUseCase.execute({ ticketId: 'unknown-ticket' })

    expect(result._unsafeUnwrapErr()).toBeInstanceOf(TicketNotFoundError)
  })

  it('returns an error result with TicketAlreadyCancelledError when the ticket is already cancelled', async () => {
    const activeTicket = makeTicket()
    ticketStore.seed(activeTicket)
    await cancelTicketUseCase.execute({ ticketId: 'ticket-1' })

    const result = await cancelTicketUseCase.execute({ ticketId: 'ticket-1' })

    expect(result._unsafeUnwrapErr()).toBeInstanceOf(TicketAlreadyCancelledError)
  })
})
