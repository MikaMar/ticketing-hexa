import { ok, err, type Result } from 'neverthrow'
import type { UnitOfWork } from '../../ports/UnitOfWork'
import type { TicketRepository } from '../../ports/repositories/TicketRepository'
import type { EventRepository } from '../../ports/repositories/EventRepository'
import type { RefundRepository } from '../../ports/repositories/RefundRepository'
import type { IdGenerator } from '../../ports/IdGenerator'
import type { Clock } from '../../ports/Clock'
import type { Logger } from '../../ports/Logger'
import { RepositoryError } from '../../errors/RepositoryError'
import { Refund, type RefundReason } from '../../entities/Refund'
import { TicketNotFoundError } from '../../errors/TicketNotFoundError'
import { EventNotFoundError } from '../../errors/EventNotFoundError'

export interface RefundTicketCommand {
  ticketId: string
  reason: RefundReason
}

export type RefundIssuerError = TicketNotFoundError | EventNotFoundError | RepositoryError

export interface RefundTransactionContext {
  ticketRepository: TicketRepository
  eventRepository: EventRepository
  refundRepository: RefundRepository
}

export class RefundIssuer {
  constructor(
    private readonly unitOfWork: UnitOfWork<RefundTransactionContext>,
    private readonly idGenerator: IdGenerator,
    private readonly clock: Clock,
    private readonly logger: Logger,
  ) {}

  async execute(command: RefundTicketCommand): Promise<Result<ReturnType<Refund['toJson']>, RefundIssuerError>> {
    const result = await this.unitOfWork.run(tx => this.issueRefund(tx, command))

    if (result.isOk()) {
      this.logger.info('refund.issued', { refundId: result.value.id, ticketId: command.ticketId, amountInCents: result.value.amountInCents })
    } else if (result.error instanceof RepositoryError) {
      this.logger.error('refund.issue_failed', { ticketId: command.ticketId, reason: result.error.message })
    } else {
      this.logger.warn('refund.issue_rejected', { ticketId: command.ticketId, reason: result.error.name })
    }

    return result
  }

  private async issueRefund(
    tx: RefundTransactionContext,
    command: RefundTicketCommand,
  ): Promise<Result<ReturnType<Refund['toJson']>, RefundIssuerError>> {
    const ticketResult = await tx.ticketRepository.findById(command.ticketId)
    if (ticketResult.isErr()) return err(ticketResult.error)

    const ticket = ticketResult.value
    if (!ticket) return err(new TicketNotFoundError(command.ticketId))

    const eventResult = await tx.eventRepository.findById(ticket.eventId)
    if (eventResult.isErr()) return err(eventResult.error)

    const event = eventResult.value
    if (!event) return err(new EventNotFoundError(ticket.eventId))

    const eligibleAmountInCents = event.refundEnabled
      ? Math.round(ticket.pricePaidInCents * event.refundPercentage / 100)
      : 0

    const rebateReclaimedAmountInCents = ticket.rebateAmountInCents
    const amountInCents = ticket.rebateBeneficiary === 'user'
      ? Math.max(0, eligibleAmountInCents - rebateReclaimedAmountInCents)
      : eligibleAmountInCents

    const refund = new Refund(
      this.idGenerator.generate(),
      ticket.id,
      command.reason,
      amountInCents,
      rebateReclaimedAmountInCents,
      this.clock.now(),
    )

    const saveResult = await tx.refundRepository.save(refund)
    if (saveResult.isErr()) return err(saveResult.error)

    return ok(refund.toJson())
  }
}
