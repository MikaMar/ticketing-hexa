import { describe, it, expect, beforeEach } from 'vitest';
import { buyTicketRoute } from './route';
import { BuyTicketUseCase } from '../../../domain/use-cases/ticket/buy-ticket-use-case';
import { Event } from '../../../domain/entities/event';
import { Money } from '../../../domain/value-objects/money';
import { User } from '../../../domain/entities/user';
import { Email } from '../../../domain/value-objects/email';
import { InMemoryEventRepository } from '../../../adapters/secondary/in-memory/in-memory-event-repository';
import { InMemoryUserRepository } from '../../../adapters/secondary/in-memory/in-memory-user-repository';
import { InMemoryTicketRepository } from '../../../adapters/secondary/in-memory/in-memory-ticket-repository';
import { createInMemoryUnitOfWork } from '../../../adapters/secondary/in-memory/in-memory-unit-of-work';
import { InMemoryLogger } from '../../../adapters/secondary/in-memory/in-memory-logger';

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

function makeUser(id = 'user-1', email = 'alice@example.com', name = 'Alice') {
  return new User(id, Email.create(email), name);
}

function buyRequest(body: unknown) {
  return new Request('http://localhost/api/tickets', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

describe('buyTicketRoute', () => {
  let eventRepository: InMemoryEventRepository;
  let userRepository: InMemoryUserRepository;
  let handleBuyTicket: ReturnType<typeof buyTicketRoute>;

  beforeEach(() => {
    eventRepository = new InMemoryEventRepository();
    userRepository = new InMemoryUserRepository();
    const ticketRepository = new InMemoryTicketRepository();

    const unitOfWork = createInMemoryUnitOfWork({
      eventRepository,
      userRepository,
      ticketRepository,
    });
    const buyTicket = new BuyTicketUseCase(
      unitOfWork,
      makeSequentialIdGenerator('ticket'),
      fixedClock,
      new InMemoryLogger(),
    );

    handleBuyTicket = buyTicketRoute(buyTicket);
  });

  it('returns 201 with the created ticket', async () => {
    eventRepository.seed(makeEvent());
    userRepository.seed(makeUser());

    const response = await handleBuyTicket(buyRequest({ userId: 'user-1', eventId: 'event-1' }));

    expect(response.status).toBe(201);
    const body = await response.json();
    expect(body.eventId).toBe('event-1');
    expect(body.userId).toBe('user-1');
    expect(body.status).toBe('active');
  });

  it('returns 400 when the body fails validation', async () => {
    const response = await handleBuyTicket(buyRequest({ userId: '' }));

    expect(response.status).toBe(400);
  });

  it('returns 404 when the event does not exist', async () => {
    userRepository.seed(makeUser());

    const response = await handleBuyTicket(
      buyRequest({ userId: 'user-1', eventId: 'unknown-event' }),
    );

    expect(response.status).toBe(404);
  });

  it('returns 404 when the user does not exist', async () => {
    eventRepository.seed(makeEvent());

    const response = await handleBuyTicket(
      buyRequest({ userId: 'unknown-user', eventId: 'event-1' }),
    );

    expect(response.status).toBe(404);
  });

  it('returns 409 when the event is full', async () => {
    eventRepository.seed(makeEvent({ availableSeats: 0 }));
    userRepository.seed(makeUser());

    const response = await handleBuyTicket(buyRequest({ userId: 'user-1', eventId: 'event-1' }));

    expect(response.status).toBe(409);
  });

  it('returns 409 when the user already has a ticket for the event', async () => {
    eventRepository.seed(makeEvent());
    userRepository.seed(makeUser());
    await handleBuyTicket(buyRequest({ userId: 'user-1', eventId: 'event-1' }));

    const response = await handleBuyTicket(buyRequest({ userId: 'user-1', eventId: 'event-1' }));

    expect(response.status).toBe(409);
  });
});
