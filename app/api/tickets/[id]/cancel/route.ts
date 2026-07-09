import type { CancelTicketUseCase } from '../../../../../domain/use-cases/ticket/cancel-ticket-use-case';
import type { RefundRepository } from '../../../../../domain/ports/repositories/refund-repository';
import { TicketDto } from '../../../../../domain/dto/ticket-dto';
import { TicketNotFoundError } from '../../../../../domain/errors/ticket-not-found-error';
import { TicketAlreadyCancelledError } from '../../../../../domain/errors/ticket-already-cancelled-error';
import { cancelTicket, refundRepository } from '../../../../../bootstrap';

export function cancelTicketRoute(
  cancelTicket: CancelTicketUseCase,
  refundRepository: RefundRepository,
) {
  return async function handleCancelTicket(_request: Request, ticketId: string): Promise<Response> {
    const result = await cancelTicket.execute({ ticketId });

    if (result.isErr()) {
      const error = result.error;
      if (error instanceof TicketNotFoundError) {
        return Response.json({ error: error.message }, { status: 404 });
      }
      if (error instanceof TicketAlreadyCancelledError) {
        return Response.json({ error: error.message }, { status: 409 });
      }
      return Response.json({ error: error.message }, { status: 500 });
    }

    const ticket = result.value;
    const refundResult = await refundRepository.findByTicketId(ticket.id);
    const refund = refundResult.isOk() ? refundResult.value : null;

    return Response.json(
      TicketDto.fromDomain(ticket, {
        refundedAmountInCents: refund?.amountInCents ?? null,
        rebateReclaimedAmountInCents: refund?.rebateReclaimedAmountInCents ?? null,
      }),
      { status: 200 },
    );
  };
}

const handleCancelTicket = cancelTicketRoute(cancelTicket, refundRepository);

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return handleCancelTicket(request, id);
}
