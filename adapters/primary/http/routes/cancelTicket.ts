import { Hono } from 'hono'
import type { CancelTicketUseCase } from '../../../../domain/use-cases/ticket/CancelTicketUseCase'
import type { RefundRepository } from '../../../../domain/ports/RefundRepository'
import { TicketNotFoundError } from '../../../../domain/errors/TicketNotFoundError'
import { TicketAlreadyCancelledError } from '../../../../domain/errors/TicketAlreadyCancelledError'

export function makeCancelTicketRoute(cancelTicket: CancelTicketUseCase, refundRepository: RefundRepository) {
  const route = new Hono()

  route.post('/:id/cancel', async (c) => {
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

  return route
}
