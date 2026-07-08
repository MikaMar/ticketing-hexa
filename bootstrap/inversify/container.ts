import 'reflect-metadata'
import { Container, decorate, injectable, inject } from 'inversify'
import { InMemoryEventRepository } from '../../adapters/secondary/in-memory/InMemoryEventRepository'
import { InMemoryUserRepository } from '../../adapters/secondary/in-memory/InMemoryUserRepository'
import { InMemoryTicketRepository } from '../../adapters/secondary/in-memory/InMemoryTicketRepository'
import { InMemoryRefundRepository } from '../../adapters/secondary/in-memory/InMemoryRefundRepository'
import { InMemoryOutboxRepository } from '../../adapters/secondary/in-memory/InMemoryOutboxRepository'
import { InMemoryUnitOfWork } from '../../adapters/secondary/in-memory/InMemoryUnitOfWork'
import { BuyTicketUseCase } from '../../domain/use-cases/ticket/BuyTicketUseCase'
import { RefundIssuer } from '../../domain/use-cases/ticket/RefundIssuer'
import { OutboxDispatcher } from '../../domain/use-cases/ticket/OutboxDispatcher'
import { CancelTicketUseCase } from '../../domain/use-cases/ticket/CancelTicketUseCase'
import { TYPES } from './types'

// Exploratory alternative to bootstrap/ticket.ts, wiring the exact same
// ticket module through an Inversify container instead of manual
// constructor calls. NOT used by server.ts or the CLI.
//
// Every class below (InMemory*Repository, BuyTicketUseCase, RefundIssuer,
// OutboxDispatcher, CancelTicketUseCase) lives in domain/ or adapters/ and
// has zero knowledge of Inversify - no @injectable()/@inject() decorators
// in their source files. decorate() attaches that metadata from the
// outside, here at the composition root, specifically to keep the domain
// layer framework-free. The cost of that: every constructor parameter has
// to be wired by hand, by index, which is exactly as verbose as it looks.

decorate(injectable(), InMemoryEventRepository)
decorate(injectable(), InMemoryUserRepository)
decorate(injectable(), InMemoryTicketRepository)
decorate(injectable(), InMemoryRefundRepository)
decorate(injectable(), InMemoryOutboxRepository)

decorate(injectable(), RefundIssuer)
decorate(inject(TYPES.TicketRepository) as ParameterDecorator, RefundIssuer, 0)
decorate(inject(TYPES.EventRepository) as ParameterDecorator, RefundIssuer, 1)
decorate(inject(TYPES.RefundRepository) as ParameterDecorator, RefundIssuer, 2)
decorate(inject(TYPES.IdGenerator) as ParameterDecorator, RefundIssuer, 3)
decorate(inject(TYPES.Clock) as ParameterDecorator, RefundIssuer, 4)

decorate(injectable(), OutboxDispatcher)
decorate(inject(TYPES.OutboxRepository) as ParameterDecorator, OutboxDispatcher, 0)
decorate(inject(TYPES.RefundIssuer) as ParameterDecorator, OutboxDispatcher, 1)

decorate(injectable(), InMemoryUnitOfWork)
decorate(inject(TYPES.EventRepository) as ParameterDecorator, InMemoryUnitOfWork, 0)
decorate(inject(TYPES.UserRepository) as ParameterDecorator, InMemoryUnitOfWork, 1)
decorate(inject(TYPES.TicketRepository) as ParameterDecorator, InMemoryUnitOfWork, 2)

decorate(injectable(), BuyTicketUseCase)
decorate(inject(TYPES.UnitOfWork) as ParameterDecorator, BuyTicketUseCase, 0)
decorate(inject(TYPES.IdGenerator) as ParameterDecorator, BuyTicketUseCase, 1)
decorate(inject(TYPES.Clock) as ParameterDecorator, BuyTicketUseCase, 2)

decorate(injectable(), CancelTicketUseCase)
decorate(inject(TYPES.TicketRepository) as ParameterDecorator, CancelTicketUseCase, 0)
decorate(inject(TYPES.OutboxRepository) as ParameterDecorator, CancelTicketUseCase, 1)
decorate(inject(TYPES.IdGenerator) as ParameterDecorator, CancelTicketUseCase, 2)
decorate(inject(TYPES.Clock) as ParameterDecorator, CancelTicketUseCase, 3)
decorate(inject(TYPES.OutboxDispatcher) as ParameterDecorator, CancelTicketUseCase, 4)

export function buildInversifyContainer(): Container {
  const container = new Container()

  container.bind(TYPES.IdGenerator).toConstantValue({ generate: () => crypto.randomUUID() })
  container.bind(TYPES.Clock).toConstantValue({ now: () => new Date() })

  container.bind(TYPES.EventRepository).to(InMemoryEventRepository).inSingletonScope()
  container.bind(TYPES.UserRepository).to(InMemoryUserRepository).inSingletonScope()
  container.bind(TYPES.TicketRepository).to(InMemoryTicketRepository).inSingletonScope()
  container.bind(TYPES.RefundRepository).to(InMemoryRefundRepository).inSingletonScope()
  container.bind(TYPES.OutboxRepository).to(InMemoryOutboxRepository).inSingletonScope()
  container.bind(TYPES.UnitOfWork).to(InMemoryUnitOfWork).inSingletonScope()

  container.bind(TYPES.RefundIssuer).to(RefundIssuer).inSingletonScope()
  container.bind(TYPES.OutboxDispatcher).to(OutboxDispatcher).inSingletonScope()
  container.bind(TYPES.BuyTicketUseCase).to(BuyTicketUseCase).inSingletonScope()
  container.bind(TYPES.CancelTicketUseCase).to(CancelTicketUseCase).inSingletonScope()

  return container
}
