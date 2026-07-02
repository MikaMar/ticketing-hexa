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

    const result = await buyTicket.execute({ userId, eventId })

    if (result.isErr()) {
      const error = result.error
      if (error instanceof EventNotFoundError || error instanceof UserNotFoundError) {
        return c.json({ error: error.message }, 404)
      }
      if (error instanceof EventFullError || error instanceof TicketAlreadyPurchasedError) {
        return c.json({ error: error.message }, 409)
      }
      return c.json({ error: error.message }, 500)
    }

    return c.json(result.value, 201)
  })

  return route
}
