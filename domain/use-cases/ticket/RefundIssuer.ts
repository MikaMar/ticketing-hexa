import { ok, err, type Result } from 'neverthrow'
import type { TicketRepository } from '../../ports/repositories/TicketRepository'
import type { EventRepository } from '../../ports/repositories/EventRepository'
import type { RefundRepository } from '../../ports/repositories/RefundRepository'
import type { IdGenerator } from '../../ports/IdGenerator'
import type { Clock } from '../../ports/Clock'
import type { RepositoryError } from '../../errors/RepositoryError'
import { Refund, type RefundReason } from '../../entities/Refund'
import { TicketNotFoundError } from '../../errors/TicketNotFoundError'
import { EventNotFoundError } from '../../errors/EventNotFoundError'

export interface RefundTicketCommand {
  ticketId: string
  reason: RefundReason
}

export type RefundIssuerError = TicketNotFoundError | EventNotFoundError | RepositoryError

export class RefundIssuer {
  constructor(
    private readonly ticketRepo: TicketRepository,
    private readonly eventRepo: EventRepository,
    private readonly refundRepo: RefundRepository,
    private readonly idGenerator: IdGenerator,
    private readonly clock: Clock,
  ) {}

  async execute(command: RefundTicketCommand): Promise<Result<Refund, RefundIssuerError>> {
    const ticketResult = await this.ticketRepo.findById(command.ticketId)
    if (ticketResult.isErr()) return err(ticketResult.error)

    const ticket = ticketResult.value
    if (!ticket) return err(new TicketNotFoundError(command.ticketId))

    const eventResult = await this.eventRepo.findById(ticket.eventId)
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

    const saveResult = await this.refundRepo.save(refund)
    if (saveResult.isErr()) return err(saveResult.error)

    return ok(refund)
  }
}
