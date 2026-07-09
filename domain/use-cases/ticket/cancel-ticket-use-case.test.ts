import { describe, it, expect, beforeEach } from 'vitest';
import { CancelTicketUseCase } from './cancel-ticket-use-case';
import { RefundIssuer } from './refund-issuer';
import { Event } from '../../entities/event';
import { Money } from '../../value-objects/money';
import { Ticket } from '../../entities/ticket';
import { TicketNotFoundError } from '../../errors/ticket-not-found-error';
import { TicketAlreadyCancelledError } from '../../errors/ticket-already-cancelled-error';
import { InMemoryEventRepository } from '../../../adapters/secondary/in-memory/in-memory-event-repository';
import { InMemoryTicketRepository } from '../../../adapters/secondary/in-memory/in-memory-ticket-repository';
import { InMemoryRefundRepository } from '../../../adapters/secondary/in-memory/in-memory-refund-repository';
import { createInMemoryUnitOfWork } from '../../../adapters/secondary/in-memory/in-memory-unit-of-work';
import { InMemoryLogger } from '../../../adapters/secondary/in-memory/in-memory-logger';

// ── fixtures ─────────────────────────────────────────────────────────────────

const FIXED_DATE = new Date('2026-01-05T00:00:00Z');
const PURCHASED_AT = new Date('2026-01-01T00:00:00Z');
const fixedClock = { now: () => FIXED_DATE };
const fixedIdGenerator = { generate: () => 'refund-id-1' };

function makeEvent(overrides: Partial<{ refundEnabled: boolean; refundPercentage: number }> = {}) {
  const { refundEnabled = true, refundPercentage = 80 } = overrides;
  return new Event(
    'event-1',
    'Concert',
    'org-1',
    100,
    50,
    new Date('2026-12-01'),
    Money.create(1000),
    refundEnabled,
    refundPercentage,
  );
}

function makeTicket(overrides: Partial<{ id: string; status: 'active' | 'cancelled' }> = {}) {
  const { id = 'ticket-1', status = 'active' } = overrides;
  return new Ticket(id, 'event-1', 'user-1', status, PURCHASED_AT, 1000);
}

// ── tests ────────────────────────────────────────────────────────────────────

describe('CancelTicketUseCase', () => {
  let eventRepository: InMemoryEventRepository;
  let ticketRepository: InMemoryTicketRepository;
  let refundRepository: InMemoryRefundRepository;
  let cancelTicketUseCase: CancelTicketUseCase;

  beforeEach(() => {
    eventRepository = new InMemoryEventRepository();
    ticketRepository = new InMemoryTicketRepository();
    refundRepository = new InMemoryRefundRepository();

    const unitOfWork = createInMemoryUnitOfWork({
      ticketRepository,
      eventRepository,
      refundRepository,
    });
    const refundIssuer = new RefundIssuer(
      unitOfWork,
      fixedIdGenerator,
      fixedClock,
      new InMemoryLogger(),
    );

    cancelTicketUseCase = new CancelTicketUseCase(
      ticketRepository,
      fixedClock,
      refundIssuer,
      new InMemoryLogger(),
    );
  });

  it('marks the ticket as cancelled', async () => {
    eventRepository.seed(makeEvent());
    await ticketRepository.save(makeTicket());

    const result = await cancelTicketUseCase.execute({ ticketId: 'ticket-1' });

    const cancelledTicket = result._unsafeUnwrap();
    expect(cancelledTicket.status).toBe('cancelled');
    expect(cancelledTicket.cancelledAt).toEqual(FIXED_DATE);
  });

  it('persists the cancelled ticket', async () => {
    eventRepository.seed(makeEvent());
    await ticketRepository.save(makeTicket());

    await cancelTicketUseCase.execute({ ticketId: 'ticket-1' });

    const persistedTicketResult = await ticketRepository.findById('ticket-1');
    expect(persistedTicketResult._unsafeUnwrap()?.status).toBe('cancelled');
  });

  it('issues a refund reflecting the event refund policy', async () => {
    eventRepository.seed(makeEvent({ refundEnabled: true, refundPercentage: 80 }));
    await ticketRepository.save(makeTicket());

    await cancelTicketUseCase.execute({ ticketId: 'ticket-1' });

    const refundResult = await refundRepository.findByTicketId('ticket-1');
    expect(refundResult._unsafeUnwrap()?.amountInCents).toBe(800);
  });

  it('cancels the ticket even when refund issuance fails', async () => {
    // no event seeded => RefundIssuer will fail to find the event
    await ticketRepository.save(makeTicket());

    const result = await cancelTicketUseCase.execute({ ticketId: 'ticket-1' });

    expect(result._unsafeUnwrap().status).toBe('cancelled');

    const refundResult = await refundRepository.findByTicketId('ticket-1');
    expect(refundResult._unsafeUnwrap()).toBeNull();
  });

  it('returns an error result with TicketNotFoundError when the ticket does not exist', async () => {
    const result = await cancelTicketUseCase.execute({ ticketId: 'unknown-ticket' });

    expect(result._unsafeUnwrapErr()).toBeInstanceOf(TicketNotFoundError);
  });

  it('returns an error result with TicketAlreadyCancelledError when the ticket is already cancelled', async () => {
    await ticketRepository.save(makeTicket({ status: 'cancelled' }));

    const result = await cancelTicketUseCase.execute({ ticketId: 'ticket-1' });

    expect(result._unsafeUnwrapErr()).toBeInstanceOf(TicketAlreadyCancelledError);
  });
});
