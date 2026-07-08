import type { IdGenerator } from '../domain/ports/IdGenerator'
import type { Clock } from '../domain/ports/Clock'
import type { InMemoryEventRepository } from '../adapters/secondary/in-memory/InMemoryEventRepository'
import { InMemoryUserRepository } from '../adapters/secondary/in-memory/InMemoryUserRepository'
import { InMemoryTicketRepository } from '../adapters/secondary/in-memory/InMemoryTicketRepository'
import { InMemoryUnitOfWork } from '../adapters/secondary/in-memory/InMemoryUnitOfWork'
import { InMemoryRefundRepository } from '../adapters/secondary/in-memory/InMemoryRefundRepository'
import { InMemoryOutboxRepository } from '../adapters/secondary/in-memory/InMemoryOutboxRepository'
import { BuyTicketUseCase } from '../domain/use-cases/ticket/BuyTicketUseCase'
import { RefundIssuer } from '../domain/use-cases/ticket/RefundIssuer'
import { OutboxDispatcher } from '../domain/use-cases/ticket/OutboxDispatcher'
import { CancelTicketUseCase } from '../domain/use-cases/ticket/CancelTicketUseCase'

export interface TicketModuleDeps {
  idGenerator: IdGenerator
  clock: Clock
  // Concrete type required: the in-memory UnitOfWork needs snapshot()/restore().
  eventRepository: InMemoryEventRepository
}

export function buildTicketModule(deps: TicketModuleDeps) {
  const userRepository = new InMemoryUserRepository()
  const ticketRepository = new InMemoryTicketRepository()
  const refundRepository = new InMemoryRefundRepository()
  const outboxRepository = new InMemoryOutboxRepository()

  const unitOfWork = new InMemoryUnitOfWork(deps.eventRepository, userRepository, ticketRepository)
  const buyTicket = new BuyTicketUseCase(unitOfWork, deps.idGenerator, deps.clock)

  const refundIssuer = new RefundIssuer(ticketRepository, deps.eventRepository, refundRepository, deps.idGenerator, deps.clock)
  const outboxDispatcher = new OutboxDispatcher(outboxRepository, refundIssuer)
  const cancelTicket = new CancelTicketUseCase(ticketRepository, outboxRepository, deps.idGenerator, deps.clock, outboxDispatcher)

  return { userRepository, ticketRepository, refundRepository, outboxRepository, buyTicket, cancelTicket }
}
