import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { z } from 'zod'
import type { BuyTicketUseCase } from '../../../domain/use-cases/BuyTicketUseCase'
import type { CancelTicketUseCase } from '../../../domain/use-cases/CancelTicketUseCase'
import type { RefundRepository } from '../../../domain/ports/RefundRepository'
import { EventNotFoundError } from '../../../domain/errors/EventNotFoundError'
import { UserNotFoundError } from '../../../domain/errors/UserNotFoundError'
import { EventFullError } from '../../../domain/errors/EventFullError'
import { TicketAlreadyPurchasedError } from '../../../domain/errors/TicketAlreadyPurchasedError'
import { TicketNotFoundError } from '../../../domain/errors/TicketNotFoundError'
import { TicketAlreadyCancelledError } from '../../../domain/errors/TicketAlreadyCancelledError'

const BuyTicketSchema = z.object({
  userId: z.string().min(1),
  eventId: z.string().min(1),
})

export function makeTicketRouter(
  buyTicket: BuyTicketUseCase,
  cancelTicket: CancelTicketUseCase,
  refundRepository: RefundRepository,
) {
  const router = new Hono()

  router.post('/', zValidator('json', BuyTicketSchema), async (c) => {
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

  router.post('/:id/cancel', async (c) => {
    const ticketId = c.req.param('id')

    try {
      const ticket = await cancelTicket.execute({ ticketId })
      const refund = await refundRepository.findByTicketId(ticket.id)

      return c.json({
        ...ticket.toJSON(),
        refundedAmountInCents: refund?.amountInCents ?? null,
        rebateReclaimedAmountInCents: refund?.rebateReclaimedAmountInCents ?? null,
      }, 200)
    } catch (err) {
      if (err instanceof TicketNotFoundError) {
        return c.json({ error: err.message }, 404)
      }
      if (err instanceof TicketAlreadyCancelledError) {
        return c.json({ error: err.message }, 409)
      }
      throw err
    }
  })

  return router
}
