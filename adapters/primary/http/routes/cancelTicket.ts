import type { CancelTicketUseCase } from '../../../../domain/use-cases/ticket/CancelTicketUseCase'
import type { RefundRepository } from '../../../../domain/ports/repositories/RefundRepository'
import { TicketNotFoundError } from '../../../../domain/errors/TicketNotFoundError'
import { TicketAlreadyCancelledError } from '../../../../domain/errors/TicketAlreadyCancelledError'

export function cancelTicketRoute(cancelTicket: CancelTicketUseCase, refundRepository: RefundRepository) {
  return async function POST(_request: Request, ticketId: string): Promise<Response> {
    const result = await cancelTicket.execute({ ticketId })

    if (result.isErr()) {
      const error = result.error
      if (error instanceof TicketNotFoundError) {
        return Response.json({ error: error.message }, { status: 404 })
      }
      if (error instanceof TicketAlreadyCancelledError) {
        return Response.json({ error: error.message }, { status: 409 })
      }
      return Response.json({ error: error.message }, { status: 500 })
    }

    const ticket = result.value
    const refundResult = await refundRepository.findByTicketId(ticket.id)
    const refund = refundResult.isOk() ? refundResult.value : null

    return Response.json(
      {
        ...ticket.toJSON(),
        refundedAmountInCents: refund?.amountInCents ?? null,
        rebateReclaimedAmountInCents: refund?.rebateReclaimedAmountInCents ?? null,
      },
      { status: 200 },
    )
  }
}
