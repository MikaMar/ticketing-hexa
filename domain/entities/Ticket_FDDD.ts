import { ok, err, type Result } from 'neverthrow'
import { InvalidTicketError } from '../errors/InvalidTicketError'
import { TicketAlreadyCancelledError } from '../errors/TicketAlreadyCancelledError'

export type TicketStatus = 'active' | 'cancelled'
export type RebateBeneficiary = 'organizer' | 'user'

// Plain, immutable data - no class, no private fields, no mutation method.
// Same public shape as entities/Ticket.ts minus `cancel()`, which becomes
// the free function below instead of an instance method.
export interface Ticket_FDDD {
  readonly id: string
  readonly eventId: string
  readonly userId: string
  readonly status: TicketStatus
  readonly purchasedAt: Date
  readonly pricePaidInCents: number
  readonly feesInCents: number
  readonly rebateAmountInCents: number
  readonly rebateBeneficiary: RebateBeneficiary | null
  readonly cancelledAt: Date | null
}

export interface CreateTicketInput {
  id: string
  eventId: string
  userId: string
  purchasedAt: Date
  pricePaidInCents: number
  feesInCents?: number
  rebateAmountInCents?: number
  rebateBeneficiary?: RebateBeneficiary | null
}

// Replaces `new Ticket(...)`: same validation rules, but returns a Result
// instead of throwing, and produces a plain object instead of an instance.
export function createTicket(input: CreateTicketInput): Result<Ticket_FDDD, InvalidTicketError> {
  const feesInCents = input.feesInCents ?? 0
  const rebateAmountInCents = input.rebateAmountInCents ?? 0
  const rebateBeneficiary = input.rebateBeneficiary ?? null

  if (input.pricePaidInCents < 0) return err(new InvalidTicketError('pricePaidInCents cannot be negative'))
  if (feesInCents < 0) return err(new InvalidTicketError('feesInCents cannot be negative'))
  if (rebateAmountInCents < 0) return err(new InvalidTicketError('rebateAmountInCents cannot be negative'))
  if (rebateAmountInCents > feesInCents) return err(new InvalidTicketError('rebateAmountInCents cannot exceed feesInCents'))
  if (rebateAmountInCents > 0 && rebateBeneficiary === null) {
    return err(new InvalidTicketError('rebateBeneficiary is required when rebateAmountInCents is set'))
  }

  return ok({
    id: input.id,
    eventId: input.eventId,
    userId: input.userId,
    status: 'active',
    purchasedAt: input.purchasedAt,
    pricePaidInCents: input.pricePaidInCents,
    feesInCents,
    rebateAmountInCents,
    rebateBeneficiary,
    cancelledAt: null,
  })
}

// Replaces `ticket.cancel(now)`: instead of mutating in place, returns a
// brand new Ticket_FDDD value (or an error if it was already cancelled).
export function cancelTicket(ticket: Ticket_FDDD, cancelledAt: Date): Result<Ticket_FDDD, TicketAlreadyCancelledError> {
  if (ticket.status === 'cancelled') return err(new TicketAlreadyCancelledError(ticket.id))

  return ok({ ...ticket, status: 'cancelled', cancelledAt })
}
