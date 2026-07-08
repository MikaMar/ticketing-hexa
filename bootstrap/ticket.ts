import type { IdGenerator } from '../domain/ports/IdGenerator'
import type { Clock } from '../domain/ports/Clock'
import type { InMemoryEventRepository } from '../adapters/secondary/db/InMemoryEventRepository'
import { InMemoryUserRepository } from '../adapters/secondary/db/InMemoryUserRepository'
import { InMemoryTicketRepository } from '../adapters/secondary/db/InMemoryTicketRepository'
import { InMemoryUnitOfWork } from '../adapters/secondary/db/InMemoryUnitOfWork'
import { InMemoryRefundRepository } from '../adapters/secondary/db/InMemoryRefundRepository'
import { InMemoryOutboxRepository } from '../adapters/secondary/db/InMemoryOutboxRepository'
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
