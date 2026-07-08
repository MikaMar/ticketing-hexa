import type { IdGenerator } from '../domain/ports/IdGenerator'
import type { Clock } from '../domain/ports/Clock'
import type { DrizzleDb } from '../adapters/secondary/postgres/client'
import { DrizzleEventRepository } from '../adapters/secondary/postgres/DrizzleEventRepository'
import { DrizzleUserRepository } from '../adapters/secondary/postgres/DrizzleUserRepository'
import { DrizzleTicketRepository } from '../adapters/secondary/postgres/DrizzleTicketRepository'
import { DrizzleUnitOfWork } from '../adapters/secondary/postgres/DrizzleUnitOfWork'
import { DrizzleRefundRepository } from '../adapters/secondary/postgres/DrizzleRefundRepository'
import { DrizzleOutboxRepository } from '../adapters/secondary/postgres/DrizzleOutboxRepository'
import { BuyTicketUseCase } from '../domain/use-cases/ticket/BuyTicketUseCase'
import { RefundIssuer } from '../domain/use-cases/ticket/RefundIssuer'
import { OutboxDispatcher } from '../domain/use-cases/ticket/OutboxDispatcher'
import { CancelTicketUseCase } from '../domain/use-cases/ticket/CancelTicketUseCase'

export interface TicketModuleDeps {
  idGenerator: IdGenerator
  clock: Clock
  db: DrizzleDb
}

export function buildTicketModule(deps: TicketModuleDeps) {
  const eventRepository = new DrizzleEventRepository(deps.db)
  const userRepository = new DrizzleUserRepository(deps.db)
  const ticketRepository = new DrizzleTicketRepository(deps.db)
  const refundRepository = new DrizzleRefundRepository(deps.db)
  const outboxRepository = new DrizzleOutboxRepository(deps.db)

  const unitOfWork = new DrizzleUnitOfWork(deps.db)
  const buyTicket = new BuyTicketUseCase(unitOfWork, deps.idGenerator, deps.clock)

  const refundIssuer = new RefundIssuer(ticketRepository, eventRepository, refundRepository, deps.idGenerator, deps.clock)
  const outboxDispatcher = new OutboxDispatcher(outboxRepository, refundIssuer)
  const cancelTicket = new CancelTicketUseCase(ticketRepository, outboxRepository, deps.idGenerator, deps.clock, outboxDispatcher)

  return { userRepository, ticketRepository, refundRepository, outboxRepository, buyTicket, cancelTicket }
}
