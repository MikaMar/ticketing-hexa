import { Hono } from 'hono'
import type { BuyTicketUseCase } from '../../../domain/use-cases/ticket/BuyTicketUseCase'
import type { CancelTicketUseCase } from '../../../domain/use-cases/ticket/CancelTicketUseCase'
import type { RefundRepository } from '../../../domain/ports/repositories/RefundRepository'
import { makeBuyTicketRoute } from './routes/buyTicket'
import { makeCancelTicketRoute } from './routes/cancelTicket'

export function makeTicketRouter(
  buyTicket: BuyTicketUseCase,
  cancelTicket: CancelTicketUseCase,
  refundRepository: RefundRepository,
) {
  const router = new Hono()

  router.route('/', makeBuyTicketRoute(buyTicket))
  router.route('/', makeCancelTicketRoute(cancelTicket, refundRepository))

  return router
}
