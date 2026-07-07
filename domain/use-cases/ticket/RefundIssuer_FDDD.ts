import { ok, err, type Result, type ResultAsync } from 'neverthrow'
import type { Event } from '../../entities/Event'
import type { IdGenerator } from '../../ports/IdGenerator'
import type { Clock } from '../../ports/Clock'
import type { RepositoryError } from '../../errors/RepositoryError'
import { TicketNotFoundError } from '../../errors/TicketNotFoundError'
import { EventNotFoundError } from '../../errors/EventNotFoundError'
import { InvalidRefundError } from '../../errors/InvalidRefundError'
import { createRefund, type Refund_FDDD, type RefundReason } from '../../entities/Refund_FDDD'
import type { Ticket_FDDD } from '../../entities/Ticket_FDDD'

export interface RefundTicketCommand_FDDD {
  ticketId: string
  reason: RefundReason
}

export type RefundIssuerError_FDDD = TicketNotFoundError | EventNotFoundError | InvalidRefundError | RepositoryError

// Dependencies as exactly the operations this use-case needs, not a named
// "repository" object it must be given as a class instance. Event is
// reused as-is (read-only here, and out of scope for this comparison).
export interface RefundIssuerDeps_FDDD {
  findTicketById: (id: string) => ResultAsync<Ticket_FDDD | null, RepositoryError>
  findEventById: (id: string) => ResultAsync<Event | null, RepositoryError>
  saveRefund: (refund: Refund_FDDD) => ResultAsync<void, RepositoryError>
  idGenerator: IdGenerator
  clock: Clock
}

// A factory function replaces the class + constructor: dependencies are
// captured in a closure instead of assigned to `this`, and the returned
// object structurally satisfies an execute()-shaped contract with no
// `implements` clause and no `new`.
export function makeRefundIssuer(deps: RefundIssuerDeps_FDDD) {
  return {
    async execute(command: RefundTicketCommand_FDDD): Promise<Result<Refund_FDDD, RefundIssuerError_FDDD>> {
      const ticketResult = await deps.findTicketById(command.ticketId)
      if (ticketResult.isErr()) return err(ticketResult.error)

      const ticket = ticketResult.value
      if (!ticket) return err(new TicketNotFoundError(command.ticketId))

      const eventResult = await deps.findEventById(ticket.eventId)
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

      const refundResult = createRefund({
        id: deps.idGenerator.generate(),
        ticketId: ticket.id,
        reason: command.reason,
        amountInCents,
        rebateReclaimedAmountInCents,
        createdAt: deps.clock.now(),
      })
      if (refundResult.isErr()) return err(refundResult.error)

      const refund = refundResult.value
      const saveResult = await deps.saveRefund(refund)
      if (saveResult.isErr()) return err(saveResult.error)

      return ok(refund)
    },
  }
}
