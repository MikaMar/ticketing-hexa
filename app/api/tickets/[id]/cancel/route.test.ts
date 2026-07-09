import { describe, it, expect, beforeEach } from 'vitest';
import { cancelTicketRoute } from './route';
import { CancelTicketUseCase } from '../../../../../domain/use-cases/ticket/cancel-ticket-use-case';
import { RefundIssuer } from '../../../../../domain/use-cases/ticket/refund-issuer';
import { Event } from '../../../../../domain/entities/event';
import { Money } from '../../../../../domain/value-objects/money';
import { Ticket } from '../../../../../domain/entities/ticket';
import { InMemoryEventRepository } from '../../../../../adapters/secondary/in-memory/in-memory-event-repository';
import { InMemoryTicketRepository } from '../../../../../adapters/secondary/in-memory/in-memory-ticket-repository';
import { InMemoryRefundRepository } from '../../../../../adapters/secondary/in-memory/in-memory-refund-repository';
import { createInMemoryUnitOfWork } from '../../../../../adapters/secondary/in-memory/in-memory-unit-of-work';
import { InMemoryLogger } from '../../../../../adapters/secondary/in-memory/in-memory-logger';

const FIXED_DATE = new Date('2026-01-05T00:00:00Z');
const fixedClock = { now: () => FIXED_DATE };

function makeSequentialIdGenerator(prefix: string) {
  let counter = 0;
  return { generate: () => `${prefix}-${++counter}` };
}

function makeEvent(
  overrides: Partial<{
    availableSeats: number;
    priceInCents: number;
    refundEnabled: boolean;
    refundPercentage: number;
  }> = {},
) {
  const {
    availableSeats = 50,
    priceInCents = 2000,
    refundEnabled = true,
    refundPercentage = 80,
  } = overrides;
  return new Event(
    'event-1',
    'Concert',
    'org-1',
    100,
    availableSeats,
    new Date('2026-12-01'),
    Money.create(priceInCents),
    refundEnabled,
    refundPercentage,
  );
}

describe('cancelTicketRoute', () => {
  let eventRepository: InMemoryEventRepository;
  let ticketRepository: InMemoryTicketRepository;
  let refundRepository: InMemoryRefundRepository;
  let handleCancelTicket: ReturnType<typeof cancelTicketRoute>;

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
      makeSequentialIdGenerator('refund'),
      fixedClock,
      new InMemoryLogger(),
    );
    const cancelTicket = new CancelTicketUseCase(
      ticketRepository,
      fixedClock,
      refundIssuer,
      new InMemoryLogger(),
    );

    handleCancelTicket = cancelTicketRoute(cancelTicket, refundRepository);
  });

  it('returns 200 with the cancelled ticket and refund details', async () => {
    eventRepository.seed(makeEvent());
    await ticketRepository.save(
      new Ticket('ticket-1', 'event-1', 'user-1', 'active', FIXED_DATE, 2000),
    );

    const response = await handleCancelTicket(
      new Request('http://localhost/api/tickets/ticket-1/cancel', { method: 'POST' }),
      'ticket-1',
    );

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.status).toBe('cancelled');
    expect(body.refundedAmountInCents).toBe(1600);
  });

  it('returns 404 when the ticket does not exist', async () => {
    const response = await handleCancelTicket(
      new Request('http://localhost/api/tickets/unknown/cancel', { method: 'POST' }),
      'unknown',
    );

    expect(response.status).toBe(404);
  });

  it('returns 409 when the ticket is already cancelled', async () => {
    await ticketRepository.save(
      new Ticket('ticket-1', 'event-1', 'user-1', 'cancelled', FIXED_DATE, 2000),
    );

    const response = await handleCancelTicket(
      new Request('http://localhost/api/tickets/ticket-1/cancel', { method: 'POST' }),
      'ticket-1',
    );

    expect(response.status).toBe(409);
  });
});
