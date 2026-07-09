import 'reflect-metadata';
import { Container, decorate, injectable, inject } from 'inversify';
import { InMemoryEventRepository } from '../../adapters/secondary/in-memory/in-memory-event-repository';
import { InMemoryUserRepository } from '../../adapters/secondary/in-memory/in-memory-user-repository';
import { InMemoryTicketRepository } from '../../adapters/secondary/in-memory/in-memory-ticket-repository';
import { InMemoryRefundRepository } from '../../adapters/secondary/in-memory/in-memory-refund-repository';
import { createInMemoryUnitOfWork } from '../../adapters/secondary/in-memory/in-memory-unit-of-work';
import { ConsoleLogger } from '../../adapters/secondary/console/console-logger';
import { BuyTicketUseCase } from '../../domain/use-cases/ticket/buy-ticket-use-case';
import { RefundIssuer } from '../../domain/use-cases/ticket/refund-issuer';
import { CancelTicketUseCase } from '../../domain/use-cases/ticket/cancel-ticket-use-case';
import { TYPES } from './types';

// Exploratory alternative to bootstrap/ticket.ts, wiring the exact same
// ticket module through an Inversify container instead of manual
// constructor calls. NOT used by server.ts or the CLI.
//
// Every class below (InMemory*Repository, BuyTicketUseCase, RefundIssuer,
// CancelTicketUseCase) lives in domain/ or adapters/ and has zero knowledge
// of Inversify - no @injectable()/@inject() decorators in their source
// files. decorate() attaches that metadata from the outside, here at the
// composition root, specifically to keep the domain layer framework-free.
// The cost of that: every constructor parameter has to be wired by hand,
// by index, which is exactly as verbose as it looks.

decorate(injectable(), InMemoryEventRepository);
decorate(injectable(), InMemoryUserRepository);
decorate(injectable(), InMemoryTicketRepository);
decorate(injectable(), InMemoryRefundRepository);
decorate(injectable(), ConsoleLogger);

decorate(injectable(), RefundIssuer);
decorate(inject(TYPES.RefundUnitOfWork) as ParameterDecorator, RefundIssuer, 0);
decorate(inject(TYPES.IdGenerator) as ParameterDecorator, RefundIssuer, 1);
decorate(inject(TYPES.Clock) as ParameterDecorator, RefundIssuer, 2);
decorate(inject(TYPES.Logger) as ParameterDecorator, RefundIssuer, 3);

decorate(injectable(), BuyTicketUseCase);
decorate(inject(TYPES.BuyTicketUnitOfWork) as ParameterDecorator, BuyTicketUseCase, 0);
decorate(inject(TYPES.IdGenerator) as ParameterDecorator, BuyTicketUseCase, 1);
decorate(inject(TYPES.Clock) as ParameterDecorator, BuyTicketUseCase, 2);
decorate(inject(TYPES.Logger) as ParameterDecorator, BuyTicketUseCase, 3);

decorate(injectable(), CancelTicketUseCase);
decorate(inject(TYPES.TicketRepository) as ParameterDecorator, CancelTicketUseCase, 0);
decorate(inject(TYPES.Clock) as ParameterDecorator, CancelTicketUseCase, 1);
decorate(inject(TYPES.RefundIssuer) as ParameterDecorator, CancelTicketUseCase, 2);
decorate(inject(TYPES.Logger) as ParameterDecorator, CancelTicketUseCase, 3);

export function buildInversifyContainer(): Container {
  const container = new Container();

  container.bind(TYPES.IdGenerator).toConstantValue({ generate: () => crypto.randomUUID() });
  container.bind(TYPES.Clock).toConstantValue({ now: () => new Date() });
  container.bind(TYPES.Logger).to(ConsoleLogger).inSingletonScope();

  container.bind(TYPES.EventRepository).to(InMemoryEventRepository).inSingletonScope();
  container.bind(TYPES.UserRepository).to(InMemoryUserRepository).inSingletonScope();
  container.bind(TYPES.TicketRepository).to(InMemoryTicketRepository).inSingletonScope();
  container.bind(TYPES.RefundRepository).to(InMemoryRefundRepository).inSingletonScope();

  container
    .bind(TYPES.BuyTicketUnitOfWork)
    .toDynamicValue((ctx) =>
      createInMemoryUnitOfWork({
        eventRepository: ctx.get<InMemoryEventRepository>(TYPES.EventRepository),
        userRepository: ctx.get<InMemoryUserRepository>(TYPES.UserRepository),
        ticketRepository: ctx.get<InMemoryTicketRepository>(TYPES.TicketRepository),
      }),
    )
    .inSingletonScope();

  container
    .bind(TYPES.RefundUnitOfWork)
    .toDynamicValue((ctx) =>
      createInMemoryUnitOfWork({
        ticketRepository: ctx.get<InMemoryTicketRepository>(TYPES.TicketRepository),
        eventRepository: ctx.get<InMemoryEventRepository>(TYPES.EventRepository),
        refundRepository: ctx.get<InMemoryRefundRepository>(TYPES.RefundRepository),
      }),
    )
    .inSingletonScope();

  container.bind(TYPES.RefundIssuer).to(RefundIssuer).inSingletonScope();
  container.bind(TYPES.BuyTicketUseCase).to(BuyTicketUseCase).inSingletonScope();
  container.bind(TYPES.CancelTicketUseCase).to(CancelTicketUseCase).inSingletonScope();

  return container;
}
