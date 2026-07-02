import { Hono } from 'hono'
import type { BuyTicketUseCase } from '../../../domain/use-cases/BuyTicketUseCase'
import { makeTicketRouter } from './ticketRouter'

export interface AppDeps {
  buyTicket: BuyTicketUseCase
}

export function buildApp(deps: AppDeps) {
  const app = new Hono()
  app.route('/tickets', makeTicketRouter(deps.buyTicket))
  return app
}
