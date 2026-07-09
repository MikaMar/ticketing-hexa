import { ok, err, type Result } from 'neverthrow';
import type { UnitOfWork } from '../../ports/unit-of-work';
import type { TicketRepository } from '../../ports/repositories/ticket-repository';
import type { EventRepository } from '../../ports/repositories/event-repository';
import type { RefundRepository } from '../../ports/repositories/refund-repository';
import type { IdGenerator } from '../../ports/id-generator';
import type { Clock } from '../../ports/clock';
import type { Logger } from '../../ports/logger';
import { RepositoryError } from '../../errors/repository-error';
import { Refund, type RefundReason } from '../../entities/refund';
import { TicketNotFoundError } from '../../errors/ticket-not-found-error';
import { EventNotFoundError } from '../../errors/event-not-found-error';

export interface RefundTicketCommand {
  ticketId: string;
  reason: RefundReason;
}

export type RefundIssuerError = TicketNotFoundError | EventNotFoundError | RepositoryError;

export interface RefundTransactionContext {
  ticketRepository: TicketRepository;
  eventRepository: EventRepository;
  refundRepository: RefundRepository;
}

export class RefundIssuer {
  constructor(
    private readonly unitOfWork: UnitOfWork<RefundTransactionContext>,
    private readonly idGenerator: IdGenerator,
    private readonly clock: Clock,
    private readonly logger: Logger,
  ) {}

  async execute(
    command: RefundTicketCommand,
  ): Promise<Result<ReturnType<Refund['toJson']>, RefundIssuerError>> {
    const result = await this.unitOfWork.run((tx) => this.issueRefund(tx, command));

    if (result.isOk()) {
      this.logger.info('refund.issued', {
        refundId: result.value.id,
        ticketId: command.ticketId,
        amountInCents: result.value.amountInCents,
      });
    } else if (result.error instanceof RepositoryError) {
      this.logger.error('refund.issue_failed', {
        ticketId: command.ticketId,
        reason: result.error.message,
      });
    } else {
      this.logger.warn('refund.issue_rejected', {
        ticketId: command.ticketId,
        reason: result.error.name,
      });
    }

    return result;
  }

  private async issueRefund(
    tx: RefundTransactionContext,
    command: RefundTicketCommand,
  ): Promise<Result<ReturnType<Refund['toJson']>, RefundIssuerError>> {
    const ticketResult = await tx.ticketRepository.findById(command.ticketId);
    if (ticketResult.isErr()) {
      return err(ticketResult.error);
    }

    const ticket = ticketResult.value;
    if (!ticket) {
      return err(new TicketNotFoundError(command.ticketId));
    }

    const eventResult = await tx.eventRepository.findById(ticket.eventId);
    if (eventResult.isErr()) {
      return err(eventResult.error);
    }

    const event = eventResult.value;
    if (!event) {
      return err(new EventNotFoundError(ticket.eventId));
    }

    const eligibleAmountInCents = event.refundEnabled
      ? Math.round((ticket.pricePaidInCents * event.refundPercentage) / 100)
      : 0;

    const rebateReclaimedAmountInCents = ticket.rebateAmountInCents;
    const amountInCents =
      ticket.rebateBeneficiary === 'user'
        ? Math.max(0, eligibleAmountInCents - rebateReclaimedAmountInCents)
        : eligibleAmountInCents;

    const refund = new Refund(
      this.idGenerator.generate(),
      ticket.id,
      command.reason,
      amountInCents,
      rebateReclaimedAmountInCents,
      this.clock.now(),
    );

    const saveResult = await tx.refundRepository.save(refund);
    if (saveResult.isErr()) {
      return err(saveResult.error);
    }

    return ok(refund.toJson());
  }
}
