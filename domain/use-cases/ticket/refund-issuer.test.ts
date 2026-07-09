import { describe, it, expect, beforeEach } from 'vitest';
import { RefundIssuer } from './refund-issuer';
import { Event } from '../../entities/event';
import { Money } from '../../value-objects/money';
import { Ticket } from '../../entities/ticket';
import { TicketNotFoundError } from '../../errors/ticket-not-found-error';
import { EventNotFoundError } from '../../errors/event-not-found-error';
import { InMemoryEventRepository } from '../../../adapters/secondary/in-memory/in-memory-event-repository';
import { InMemoryTicketRepository } from '../../../adapters/secondary/in-memory/in-memory-ticket-repository';
import { InMemoryRefundRepository } from '../../../adapters/secondary/in-memory/in-memory-refund-repository';
import { createInMemoryUnitOfWork } from '../../../adapters/secondary/in-memory/in-memory-unit-of-work';
import { InMemoryLogger } from '../../../adapters/secondary/in-memory/in-memory-logger';

// ── fixtures ─────────────────────────────────────────────────────────────────

const FIXED_DATE = new Date('2026-01-05T00:00:00Z');
const PURCHASED_AT = new Date('2026-01-01T00:00:00Z');
const FIXED_REFUND_ID = 'refund-id-1';
const fixedClock = { now: () => FIXED_DATE };
const fixedIdGenerator = { generate: () => FIXED_REFUND_ID };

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

function makeTicket(
  overrides: Partial<{
    pricePaidInCents: number;
    feesInCents: number;
    rebateAmountInCents: number;
    rebateBeneficiary: 'organizer' | 'user' | null;
  }> = {},
) {
  const {
    pricePaidInCents = 1000,
    feesInCents = 0,
    rebateAmountInCents = 0,
    rebateBeneficiary = null,
  } = overrides;

  return new Ticket(
    'ticket-1',
    'event-1',
    'user-1',
    'active',
    PURCHASED_AT,
    pricePaidInCents,
    feesInCents,
    rebateAmountInCents,
    rebateBeneficiary,
  );
}

// ── tests ────────────────────────────────────────────────────────────────────

describe('RefundIssuer', () => {
  let eventRepository: InMemoryEventRepository;
  let ticketRepository: InMemoryTicketRepository;
  let refundRepository: InMemoryRefundRepository;
  let refundIssuer: RefundIssuer;

  beforeEach(() => {
    eventRepository = new InMemoryEventRepository();
    ticketRepository = new InMemoryTicketRepository();
    refundRepository = new InMemoryRefundRepository();
    const unitOfWork = createInMemoryUnitOfWork({
      ticketRepository,
      eventRepository,
      refundRepository,
    });
    refundIssuer = new RefundIssuer(unitOfWork, fixedIdGenerator, fixedClock, new InMemoryLogger());
  });

  it('refunds pricePaidInCents times the event refundPercentage when refunds are enabled', async () => {
    eventRepository.seed(makeEvent({ refundEnabled: true, refundPercentage: 80 }));
    await ticketRepository.save(makeTicket({ pricePaidInCents: 1000 }));

    const result = await refundIssuer.execute({ ticketId: 'ticket-1', reason: 'cancellation' });

    expect(result._unsafeUnwrap().amountInCents).toBe(800);
  });

  it('refunds nothing when the event has refunds disabled', async () => {
    eventRepository.seed(makeEvent({ refundEnabled: false, refundPercentage: 80 }));
    await ticketRepository.save(makeTicket({ pricePaidInCents: 1000 }));

    const result = await refundIssuer.execute({ ticketId: 'ticket-1', reason: 'cancellation' });

    expect(result._unsafeUnwrap().amountInCents).toBe(0);
  });

  it('rounds the refunded amount to the nearest cent', async () => {
    eventRepository.seed(makeEvent({ refundEnabled: true, refundPercentage: 33 }));
    await ticketRepository.save(makeTicket({ pricePaidInCents: 1001 }));

    const result = await refundIssuer.execute({ ticketId: 'ticket-1', reason: 'cancellation' });

    expect(result._unsafeUnwrap().amountInCents).toBe(330);
  });

  it('reclaims a user-side rebate by deducting it from the refund', async () => {
    eventRepository.seed(makeEvent({ refundEnabled: true, refundPercentage: 100 }));
    await ticketRepository.save(
      makeTicket({
        pricePaidInCents: 1000,
        feesInCents: 200,
        rebateAmountInCents: 150,
        rebateBeneficiary: 'user',
      }),
    );

    const result = await refundIssuer.execute({ ticketId: 'ticket-1', reason: 'cancellation' });

    const refund = result._unsafeUnwrap();
    expect(refund.amountInCents).toBe(850);
    expect(refund.rebateReclaimedAmountInCents).toBe(150);
  });

  it('never lets a reclaimed user rebate push the refund below zero', async () => {
    eventRepository.seed(makeEvent({ refundEnabled: true, refundPercentage: 10 }));
    await ticketRepository.save(
      makeTicket({
        pricePaidInCents: 1000,
        feesInCents: 200,
        rebateAmountInCents: 150,
        rebateBeneficiary: 'user',
      }),
    );

    const result = await refundIssuer.execute({ ticketId: 'ticket-1', reason: 'cancellation' });

    expect(result._unsafeUnwrap().amountInCents).toBe(0);
  });

  it('records an organizer-side rebate as reclaimed without touching the refund amount', async () => {
    eventRepository.seed(makeEvent({ refundEnabled: true, refundPercentage: 100 }));
    await ticketRepository.save(
      makeTicket({
        pricePaidInCents: 1000,
        feesInCents: 200,
        rebateAmountInCents: 150,
        rebateBeneficiary: 'organizer',
      }),
    );

    const result = await refundIssuer.execute({ ticketId: 'ticket-1', reason: 'cancellation' });

    const refund = result._unsafeUnwrap();
    expect(refund.amountInCents).toBe(1000);
    expect(refund.rebateReclaimedAmountInCents).toBe(150);
  });

  it('persists the refund', async () => {
    eventRepository.seed(makeEvent());
    await ticketRepository.save(makeTicket());

    await refundIssuer.execute({ ticketId: 'ticket-1', reason: 'cancellation' });

    const persistedRefundResult = await refundRepository.findByTicketId('ticket-1');
    expect(persistedRefundResult._unsafeUnwrap()?.id).toBe(FIXED_REFUND_ID);
  });

  it('returns an error result with TicketNotFoundError when the ticket does not exist', async () => {
    const result = await refundIssuer.execute({
      ticketId: 'unknown-ticket',
      reason: 'cancellation',
    });

    expect(result._unsafeUnwrapErr()).toBeInstanceOf(TicketNotFoundError);
  });

  it('returns an error result with EventNotFoundError when the ticket references an event that no longer exists', async () => {
    await ticketRepository.save(makeTicket());

    const result = await refundIssuer.execute({ ticketId: 'ticket-1', reason: 'cancellation' });

    expect(result._unsafeUnwrapErr()).toBeInstanceOf(EventNotFoundError);
  });
});
