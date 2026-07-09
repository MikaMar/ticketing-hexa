import { describe, it, expect, beforeEach } from 'vitest';
import { errAsync, type ResultAsync } from 'neverthrow';
import { BuyTicketUseCase } from './buy-ticket-use-case';
import { Event } from '../../entities/event';
import { Money } from '../../value-objects/money';
import { User } from '../../entities/user';
import { Email } from '../../value-objects/email';
import { RepositoryError } from '../../errors/repository-error';
import { EventNotFoundError } from '../../errors/event-not-found-error';
import { UserNotFoundError } from '../../errors/user-not-found-error';
import { EventFullError } from '../../errors/event-full-error';
import { TicketAlreadyPurchasedError } from '../../errors/ticket-already-purchased-error';
import { InMemoryEventRepository } from '../../../adapters/secondary/in-memory/in-memory-event-repository';
import { InMemoryUserRepository } from '../../../adapters/secondary/in-memory/in-memory-user-repository';
import { InMemoryTicketRepository } from '../../../adapters/secondary/in-memory/in-memory-ticket-repository';
import { createInMemoryUnitOfWork } from '../../../adapters/secondary/in-memory/in-memory-unit-of-work';
import { InMemoryLogger } from '../../../adapters/secondary/in-memory/in-memory-logger';

// ── fixtures ─────────────────────────────────────────────────────────────────

const FIXED_DATE = new Date('2026-01-01T00:00:00Z');
const FIXED_TICKET_ID = 'ticket-id-1';

const fixedClock = { now: () => FIXED_DATE };

function makeSequentialIdGenerator() {
  let counter = 0;
  return { generate: () => `ticket-id-${++counter}` };
}

function makeEvent(availableSeats = 50, priceInCents = 1000) {
  return new Event(
    'event-1',
    'Concert',
    'org-1',
    100,
    availableSeats,
    new Date('2026-12-01'),
    Money.create(priceInCents),
  );
}

function makeUser(id = 'user-1', email = 'alice@example.com', name = 'Alice') {
  return new User(id, Email.create(email), name);
}

// ── tests ────────────────────────────────────────────────────────────────────

describe('BuyTicketUseCase', () => {
  let eventRepository: InMemoryEventRepository;
  let userRepository: InMemoryUserRepository;
  let ticketRepository: InMemoryTicketRepository;
  let buyTicketUseCase: BuyTicketUseCase;

  beforeEach(() => {
    eventRepository = new InMemoryEventRepository();
    userRepository = new InMemoryUserRepository();
    ticketRepository = new InMemoryTicketRepository();
    const unitOfWork = createInMemoryUnitOfWork({
      eventRepository,
      userRepository,
      ticketRepository,
    });
    buyTicketUseCase = new BuyTicketUseCase(
      unitOfWork,
      makeSequentialIdGenerator(),
      fixedClock,
      new InMemoryLogger(),
    );
  });

  it('creates a ticket when event and user exist', async () => {
    eventRepository.seed(makeEvent());
    userRepository.seed(makeUser());

    const result = await buyTicketUseCase.execute({ userId: 'user-1', eventId: 'event-1' });

    const createdTicket = result._unsafeUnwrap();
    expect(createdTicket.id).toBe(FIXED_TICKET_ID);
    expect(createdTicket.eventId).toBe('event-1');
    expect(createdTicket.userId).toBe('user-1');
    expect(createdTicket.status).toBe('active');
    expect(createdTicket.purchasedAt).toEqual(FIXED_DATE);
  });

  it('captures the event price as pricePaidInCents and defaults fees and rebate to zero', async () => {
    eventRepository.seed(makeEvent(50, 2500));
    userRepository.seed(makeUser());

    const result = await buyTicketUseCase.execute({ userId: 'user-1', eventId: 'event-1' });

    const createdTicket = result._unsafeUnwrap();
    expect(createdTicket.pricePaidInCents).toBe(2500);
    expect(createdTicket.feesInCents).toBe(0);
    expect(createdTicket.rebateAmountInCents).toBe(0);
    expect(createdTicket.rebateBeneficiary).toBeNull();
  });

  it('captures fees and rebate details from the command when provided', async () => {
    eventRepository.seed(makeEvent(50, 2500));
    userRepository.seed(makeUser());

    const result = await buyTicketUseCase.execute({
      userId: 'user-1',
      eventId: 'event-1',
      feesInCents: 300,
      rebateAmountInCents: 100,
      rebateBeneficiary: 'user',
    });

    const createdTicket = result._unsafeUnwrap();
    expect(createdTicket.feesInCents).toBe(300);
    expect(createdTicket.rebateAmountInCents).toBe(100);
    expect(createdTicket.rebateBeneficiary).toBe('user');
  });

  it('decrements available seats after purchase', async () => {
    eventRepository.seed(makeEvent(10));
    userRepository.seed(makeUser());

    await buyTicketUseCase.execute({ userId: 'user-1', eventId: 'event-1' });

    const updatedEventResult = await eventRepository.findById('event-1');
    expect(updatedEventResult._unsafeUnwrap()?.availableSeats).toBe(9);
  });

  it('returns an error result with EventNotFoundError when event does not exist', async () => {
    userRepository.seed(makeUser());

    const result = await buyTicketUseCase.execute({ userId: 'user-1', eventId: 'unknown-event' });

    expect(result._unsafeUnwrapErr()).toBeInstanceOf(EventNotFoundError);
  });

  it('returns an error result with UserNotFoundError when user does not exist', async () => {
    eventRepository.seed(makeEvent());

    const result = await buyTicketUseCase.execute({ userId: 'unknown-user', eventId: 'event-1' });

    expect(result._unsafeUnwrapErr()).toBeInstanceOf(UserNotFoundError);
  });

  it('returns an error result with EventFullError when no seats are available', async () => {
    eventRepository.seed(makeEvent(0));
    userRepository.seed(makeUser());

    const result = await buyTicketUseCase.execute({ userId: 'user-1', eventId: 'event-1' });

    expect(result._unsafeUnwrapErr()).toBeInstanceOf(EventFullError);
  });

  it('returns an error result with TicketAlreadyPurchasedError when user already has a ticket for this event', async () => {
    eventRepository.seed(makeEvent());
    userRepository.seed(makeUser());

    await buyTicketUseCase.execute({ userId: 'user-1', eventId: 'event-1' });

    const result = await buyTicketUseCase.execute({ userId: 'user-1', eventId: 'event-1' });

    expect(result._unsafeUnwrapErr()).toBeInstanceOf(TicketAlreadyPurchasedError);
  });

  // ── transactional behaviour ────────────────────────────────────────────────

  describe('transactional behaviour', () => {
    it('prevents overselling when two purchases race for the last seat', async () => {
      eventRepository.seed(makeEvent(1));
      userRepository.seed(makeUser('user-1', 'alice@example.com', 'Alice'));
      userRepository.seed(makeUser('user-2', 'bob@example.com', 'Bob'));

      const results = await Promise.all([
        buyTicketUseCase.execute({ userId: 'user-1', eventId: 'event-1' }),
        buyTicketUseCase.execute({ userId: 'user-2', eventId: 'event-1' }),
      ]);

      expect(results.filter((r) => r.isOk())).toHaveLength(1);
      const failure = results.find((r) => r.isErr());
      expect(failure?._unsafeUnwrapErr()).toBeInstanceOf(EventFullError);

      const finalEvent = (await eventRepository.findById('event-1'))._unsafeUnwrap();
      expect(finalEvent?.availableSeats).toBe(0);
    });

    it('rolls back the ticket write when persisting the event fails', async () => {
      class FailingEventSaveRepository extends InMemoryEventRepository {
        override save(): ResultAsync<void, RepositoryError> {
          return errAsync(new RepositoryError('write failed'));
        }
      }
      const failingEventRepository = new FailingEventSaveRepository();
      failingEventRepository.seed(makeEvent(10));
      userRepository.seed(makeUser());
      const useCase = new BuyTicketUseCase(
        createInMemoryUnitOfWork({
          eventRepository: failingEventRepository,
          userRepository,
          ticketRepository,
        }),
        makeSequentialIdGenerator(),
        fixedClock,
        new InMemoryLogger(),
      );

      const result = await useCase.execute({ userId: 'user-1', eventId: 'event-1' });

      expect(result._unsafeUnwrapErr()).toBeInstanceOf(RepositoryError);
      // The ticket saved before the failing event write must have been rolled back.
      const orphanTicket = (
        await ticketRepository.findByEventIdAndUserId('event-1', 'user-1')
      )._unsafeUnwrap();
      expect(orphanTicket).toBeNull();
    });
  });
});
