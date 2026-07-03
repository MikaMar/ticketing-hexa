import { Hono } from 'hono'
import type { CancelTicketUseCase } from '../../../../domain/use-cases/ticket/CancelTicketUseCase'
import type { RefundRepository } from '../../../../domain/ports/repositories/RefundRepository'
import { TicketNotFoundError } from '../../../../domain/errors/TicketNotFoundError'
import { TicketAlreadyCancelledError } from '../../../../domain/errors/TicketAlreadyCancelledError'

export function makeCancelTicketRoute(cancelTicket: CancelTicketUseCase, refundRepository: RefundRepository) {
  const route = new Hono()

  route.post('/:id/cancel', async (c) => {
    const ticketId = c.req.param('id')

    const result = await cancelTicket.execute({ ticketId })

    if (result.isErr()) {
      const error = result.error
      if (error instanceof TicketNotFoundError) {
        return c.json({ error: error.message }, 404)
      }
      if (error instanceof TicketAlreadyCancelledError) {
        return c.json({ error: error.message }, 409)
      }
      return c.json({ error: error.message }, 500)
    }

    const ticket = result.value
    const refundResult = await refundRepository.findByTicketId(ticket.id)
    const refund = refundResult.isOk() ? refundResult.value : null

    return c.json({
      ...ticket.toJSON(),
      refundedAmountInCents: refund?.amountInCents ?? null,
      rebateReclaimedAmountInCents: refund?.rebateReclaimedAmountInCents ?? null,
    }, 200)
  })

  return route
}
