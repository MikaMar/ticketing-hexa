import { Hono } from 'hono'
import type { BuyTicketUseCase } from '../../../domain/use-cases/ticket/BuyTicketUseCase'
import type { CancelTicketUseCase } from '../../../domain/use-cases/ticket/CancelTicketUseCase'
import type { RefundRepository } from '../../../domain/ports/repositories/RefundRepository'
import { makeTicketRouter } from './ticketRouter'

export interface AppDeps {
  buyTicket: BuyTicketUseCase
  cancelTicket: CancelTicketUseCase
  refundRepository: RefundRepository
}

export function buildApp(deps: AppDeps) {
  const app = new Hono()
  app.route('/tickets', makeTicketRouter(deps.buyTicket, deps.cancelTicket, deps.refundRepository))
  return app
}
