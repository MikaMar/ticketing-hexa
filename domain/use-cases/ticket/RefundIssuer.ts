import type { TicketRepository } from '../../ports/TicketRepository'
import type { EventRepository } from '../../ports/EventRepository'
import type { RefundRepository } from '../../ports/RefundRepository'
import type { IdGenerator } from '../../ports/IdGenerator'
import type { Clock } from '../../ports/Clock'
import { Refund, type RefundReason } from '../../entities/Refund'
import { TicketNotFoundError } from '../../errors/TicketNotFoundError'
import { EventNotFoundError } from '../../errors/EventNotFoundError'

export interface RefundTicketCommand {
  ticketId: string
  reason: RefundReason
}

export class RefundIssuer {
  constructor(
    private readonly ticketRepo: TicketRepository,
    private readonly eventRepo: EventRepository,
    private readonly refundRepo: RefundRepository,
    private readonly idGenerator: IdGenerator,
    private readonly clock: Clock,
  ) {}

  async execute(command: RefundTicketCommand): Promise<Refund> {
    const ticket = await this.ticketRepo.findById(command.ticketId)
    if (!ticket) throw new TicketNotFoundError(command.ticketId)

    const event = await this.eventRepo.findById(ticket.eventId)
    if (!event) throw new EventNotFoundError(ticket.eventId)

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

    await this.refundRepo.save(refund)
    return refund
  }
}
