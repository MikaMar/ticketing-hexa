import type { IdGenerator } from '../domain/ports/id-generator';
import type { Clock } from '../domain/ports/clock';
import type { DrizzleDb } from '../adapters/secondary/postgres/client';
import { DrizzleEventRepository } from '../adapters/secondary/postgres/drizzle-event-repository';
import { DrizzleUserRepository } from '../adapters/secondary/postgres/drizzle-user-repository';
import { DrizzleTicketRepository } from '../adapters/secondary/postgres/drizzle-ticket-repository';
import { DrizzleRefundRepository } from '../adapters/secondary/postgres/drizzle-refund-repository';
import { createDrizzleUnitOfWork } from '../adapters/secondary/postgres/drizzle-unit-of-work';
import { ConsoleLogger } from '../adapters/secondary/console/console-logger';
import { BuyTicketUseCase } from '../domain/use-cases/ticket/buy-ticket-use-case';
import { RefundIssuer } from '../domain/use-cases/ticket/refund-issuer';
import { CancelTicketUseCase } from '../domain/use-cases/ticket/cancel-ticket-use-case';

export interface TicketModuleDeps {
  idGenerator: IdGenerator;
  clock: Clock;
  db: DrizzleDb;
}

export function buildTicketModule(deps: TicketModuleDeps) {
  const logger = new ConsoleLogger();
  const ticketRepository = new DrizzleTicketRepository(deps.db);
  const refundRepository = new DrizzleRefundRepository(deps.db);

  const buyTicketUnitOfWork = createDrizzleUnitOfWork(deps.db, {
    eventRepository: (trx) => new DrizzleEventRepository(trx),
    userRepository: (trx) => new DrizzleUserRepository(trx),
    ticketRepository: (trx) => new DrizzleTicketRepository(trx),
  });

  const refundUnitOfWork = createDrizzleUnitOfWork(deps.db, {
    ticketRepository: (trx) => new DrizzleTicketRepository(trx),
    eventRepository: (trx) => new DrizzleEventRepository(trx),
    refundRepository: (trx) => new DrizzleRefundRepository(trx),
  });

  const buyTicket = new BuyTicketUseCase(buyTicketUnitOfWork, deps.idGenerator, deps.clock, logger);
  const refundIssuer = new RefundIssuer(refundUnitOfWork, deps.idGenerator, deps.clock, logger);
  const cancelTicket = new CancelTicketUseCase(ticketRepository, deps.clock, refundIssuer, logger);

  return { ticketRepository, refundRepository, buyTicket, cancelTicket };
}
