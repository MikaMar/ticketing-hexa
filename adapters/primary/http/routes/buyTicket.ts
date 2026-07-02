import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { z } from 'zod'
import type { BuyTicketUseCase } from '../../../../domain/use-cases/ticket/BuyTicketUseCase'
import { EventNotFoundError } from '../../../../domain/errors/EventNotFoundError'
import { UserNotFoundError } from '../../../../domain/errors/UserNotFoundError'
import { EventFullError } from '../../../../domain/errors/EventFullError'
import { TicketAlreadyPurchasedError } from '../../../../domain/errors/TicketAlreadyPurchasedError'

const BuyTicketSchema = z.object({
  userId: z.string().min(1),
  eventId: z.string().min(1),
})

export function makeBuyTicketRoute(buyTicket: BuyTicketUseCase) {
  const route = new Hono()

  route.post('/', zValidator('json', BuyTicketSchema), async (c) => {
    const { userId, eventId } = c.req.valid('json')

    try {
      const ticket = await buyTicket.execute({ userId, eventId })
      return c.json(ticket, 201)
    } catch (err) {
      if (err instanceof EventNotFoundError || err instanceof UserNotFoundError) {
        return c.json({ error: err.message }, 404)
      }
      if (err instanceof EventFullError || err instanceof TicketAlreadyPurchasedError) {
        return c.json({ error: err.message }, 409)
      }
      throw err
    }
  })

  return route
}
