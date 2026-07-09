import { describe, it, expect } from 'vitest';
import { buildInversifyContainer } from './container';
import { TYPES } from './types';
import { BuyTicketUseCase } from '../../domain/use-cases/ticket/buy-ticket-use-case';
import { CancelTicketUseCase } from '../../domain/use-cases/ticket/cancel-ticket-use-case';
import type { InMemoryEventRepository } from '../../adapters/secondary/in-memory/in-memory-event-repository';
import type { InMemoryUserRepository } from '../../adapters/secondary/in-memory/in-memory-user-repository';
import { Event } from '../../domain/entities/event';
import { Money } from '../../domain/value-objects/money';
import { User } from '../../domain/entities/user';
import { Email } from '../../domain/value-objects/email';

describe('Inversify container (exploratory alternative to bootstrap/ticket.ts)', () => {
  it('resolves a fully-wired BuyTicketUseCase that behaves identically to the manual composition root', async () => {
    const container = buildInversifyContainer();

    const eventRepository = container.get<InMemoryEventRepository>(TYPES.EventRepository);
    const userRepository = container.get<InMemoryUserRepository>(TYPES.UserRepository);
    eventRepository.seed(
      new Event(
        'event-1',
        'Techno Night',
        'org-1',
        200,
        200,
        new Date('2026-12-31'),
        Money.create(1000),
      ),
    );
    userRepository.seed(new User('user-1', Email.create('alice@example.com'), 'Alice'));

    const buyTicket = container.get<BuyTicketUseCase>(TYPES.BuyTicketUseCase);
    const result = await buyTicket.execute({ userId: 'user-1', eventId: 'event-1' });

    const ticket = result._unsafeUnwrap();
    expect(ticket.eventId).toBe('event-1');
    expect(ticket.userId).toBe('user-1');
    expect(ticket.status).toBe('active');
  });

  it('resolves a CancelTicketUseCase that shares the container singleton state with BuyTicketUseCase', async () => {
    const container = buildInversifyContainer();

    const eventRepository = container.get<InMemoryEventRepository>(TYPES.EventRepository);
    const userRepository = container.get<InMemoryUserRepository>(TYPES.UserRepository);
    eventRepository.seed(
      new Event(
        'event-1',
        'Techno Night',
        'org-1',
        200,
        200,
        new Date('2026-12-31'),
        Money.create(1000),
        true,
        50,
      ),
    );
    userRepository.seed(new User('user-1', Email.create('alice@example.com'), 'Alice'));

    const buyTicket = container.get<BuyTicketUseCase>(TYPES.BuyTicketUseCase);
    const purchaseResult = await buyTicket.execute({ userId: 'user-1', eventId: 'event-1' });
    const purchasedTicket = purchaseResult._unsafeUnwrap();

    const cancelTicket = container.get<CancelTicketUseCase>(TYPES.CancelTicketUseCase);
    const cancelResult = await cancelTicket.execute({ ticketId: purchasedTicket.id });

    expect(cancelResult._unsafeUnwrap().status).toBe('cancelled');
  });
});
