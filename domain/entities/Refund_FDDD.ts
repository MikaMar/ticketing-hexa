import { ok, err, type Result } from 'neverthrow'
import { InvalidRefundError } from '../errors/InvalidRefundError'

export type RefundReason = 'cancellation'

export interface Refund_FDDD {
  readonly id: string
  readonly ticketId: string
  readonly reason: RefundReason
  readonly amountInCents: number
  readonly rebateReclaimedAmountInCents: number
  readonly createdAt: Date
}

export interface CreateRefundInput {
  id: string
  ticketId: string
  reason: RefundReason
  amountInCents: number
  rebateReclaimedAmountInCents: number
  createdAt: Date
}

export function createRefund(input: CreateRefundInput): Result<Refund_FDDD, InvalidRefundError> {
  if (input.amountInCents < 0) return err(new InvalidRefundError('amountInCents cannot be negative'))
  if (input.rebateReclaimedAmountInCents < 0) return err(new InvalidRefundError('rebateReclaimedAmountInCents cannot be negative'))

  return ok({
    id: input.id,
    ticketId: input.ticketId,
    reason: input.reason,
    amountInCents: input.amountInCents,
    rebateReclaimedAmountInCents: input.rebateReclaimedAmountInCents,
    createdAt: input.createdAt,
  })
}
