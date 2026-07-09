import { ok, err, type Result } from 'neverthrow';
import type { TicketRepository } from '../../ports/repositories/ticket-repository';
import type { Clock } from '../../ports/clock';
import type { RefundIssuer } from './refund-issuer';
import type { Logger } from '../../ports/logger';
import type { UseCase } from '../use-case';
import { RepositoryError } from '../../errors/repository-error';
import { Ticket } from '../../entities/ticket';
import { TicketNotFoundError } from '../../errors/ticket-not-found-error';
import { TicketAlreadyCancelledError } from '../../errors/ticket-already-cancelled-error';

export interface CancelTicketCommand {
  ticketId: string;
}

export type CancelTicketError = TicketNotFoundError | TicketAlreadyCancelledError | RepositoryError;

export class CancelTicketUseCase implements UseCase<
  CancelTicketCommand,
  Ticket,
  CancelTicketError
> {
  constructor(
    private readonly ticketRepo: TicketRepository,
    private readonly clock: Clock,
    private readonly refundIssuer: RefundIssuer,
    private readonly logger: Logger,
  ) {}

  async execute(command: CancelTicketCommand): Promise<Result<Ticket, CancelTicketError>> {
    const result = await this.cancelTicket(command);

    if (result.isOk()) {
      this.logger.info('ticket.cancelled', { ticketId: command.ticketId });
    } else if (result.error instanceof RepositoryError) {
      this.logger.error('ticket.cancel_failed', {
        ticketId: command.ticketId,
        reason: result.error.message,
      });
    } else {
      this.logger.warn('ticket.cancel_rejected', {
        ticketId: command.ticketId,
        reason: result.error.name,
      });
    }

    return result;
  }

  private async cancelTicket(
    command: CancelTicketCommand,
  ): Promise<Result<Ticket, CancelTicketError>> {
    const ticketResult = await this.ticketRepo.findById(command.ticketId);
    if (ticketResult.isErr()) {
      return err(ticketResult.error);
    }

    const ticket = ticketResult.value;
    if (!ticket) {
      return err(new TicketNotFoundError(command.ticketId));
    }
    if (ticket.status === 'cancelled') {
      return err(new TicketAlreadyCancelledError(ticket.id));
    }

    const now = this.clock.now();
    ticket.cancel(now);

    const saveTicketResult = await this.ticketRepo.save(ticket);
    if (saveTicketResult.isErr()) {
      return err(saveTicketResult.error);
    }

    // best-effort: a failed refund does not undo the cancellation
    await this.refundIssuer.execute({ ticketId: ticket.id, reason: 'cancellation' });

    return ok(ticket);
  }
}
