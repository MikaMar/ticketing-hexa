import { z } from 'zod';
import type { BuyTicketUseCase } from '../../../domain/use-cases/ticket/buy-ticket-use-case';
import { TicketDto } from '../../../domain/dto/ticket-dto';
import { EventNotFoundError } from '../../../domain/errors/event-not-found-error';
import { UserNotFoundError } from '../../../domain/errors/user-not-found-error';
import { EventFullError } from '../../../domain/errors/event-full-error';
import { TicketAlreadyPurchasedError } from '../../../domain/errors/ticket-already-purchased-error';
import { buyTicket } from '../../../bootstrap';

const BuyTicketSchema = z.object({
  userId: z.string().min(1),
  eventId: z.string().min(1),
});

export function buyTicketRoute(buyTicket: BuyTicketUseCase) {
  return async function POST(request: Request): Promise<Response> {
    const parseResult = BuyTicketSchema.safeParse(await request.json());
    if (!parseResult.success) {
      return Response.json({ error: parseResult.error.issues }, { status: 400 });
    }

    const result = await buyTicket.execute(parseResult.data);

    if (result.isErr()) {
      const error = result.error;
      if (error instanceof EventNotFoundError || error instanceof UserNotFoundError) {
        return Response.json({ error: error.message }, { status: 404 });
      }
      if (error instanceof EventFullError || error instanceof TicketAlreadyPurchasedError) {
        return Response.json({ error: error.message }, { status: 409 });
      }
      return Response.json({ error: error.message }, { status: 500 });
    }

    return Response.json(TicketDto.fromDomain(result.value), { status: 201 });
  };
}

export const POST = buyTicketRoute(buyTicket);
