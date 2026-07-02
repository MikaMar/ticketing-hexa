import { describe, it, expect } from 'vitest'
import { Ticket } from '../Ticket'
import { InvalidTicketError } from '../../errors/InvalidTicketError'
import { TicketAlreadyCancelledError } from '../../errors/TicketAlreadyCancelledError'

const PURCHASED_AT = new Date('2026-01-01T00:00:00Z')
const CANCELLED_AT = new Date('2026-01-02T00:00:00Z')

function makeTicket(overrides: Partial<{
  pricePaidInCents: number
  feesInCents: number
  rebateAmountInCents: number
  rebateBeneficiary: 'organizer' | 'user' | null
}> = {}) {
  const {
    pricePaidInCents = 1000,
    feesInCents = 0,
    rebateAmountInCents = 0,
    rebateBeneficiary = null,
  } = overrides

  return new Ticket(
    'ticket-1', 'event-1', 'user-1', 'active', PURCHASED_AT,
    pricePaidInCents, feesInCents, rebateAmountInCents, rebateBeneficiary,
  )
}

describe('Ticket', () => {
  it('throws InvalidTicketError when pricePaidInCents is negative', () => {
    expect(() => makeTicket({ pricePaidInCents: -1 })).toThrow(InvalidTicketError)
  })

  it('throws InvalidTicketError when feesInCents is negative', () => {
    expect(() => makeTicket({ feesInCents: -1 })).toThrow(InvalidTicketError)
  })

  it('throws InvalidTicketError when rebateAmountInCents is negative', () => {
    expect(() => makeTicket({ rebateAmountInCents: -1 })).toThrow(InvalidTicketError)
  })

  it('throws InvalidTicketError when rebateAmountInCents exceeds feesInCents', () => {
    expect(() => makeTicket({ feesInCents: 100, rebateAmountInCents: 101, rebateBeneficiary: 'user' }))
      .toThrow(InvalidTicketError)
  })

  it('throws InvalidTicketError when rebateAmountInCents is set without a rebateBeneficiary', () => {
    expect(() => makeTicket({ feesInCents: 100, rebateAmountInCents: 50, rebateBeneficiary: null }))
      .toThrow(InvalidTicketError)
  })

  it('defaults feesInCents, rebateAmountInCents and rebateBeneficiary when not provided', () => {
    const ticket = new Ticket('ticket-1', 'event-1', 'user-1', 'active', PURCHASED_AT, 1000)
    expect(ticket.feesInCents).toBe(0)
    expect(ticket.rebateAmountInCents).toBe(0)
    expect(ticket.rebateBeneficiary).toBeNull()
  })

  it('has status active, no cancelledAt, refundedAmountInCents or rebateReclaimedAmountInCents before cancellation', () => {
    const ticket = makeTicket()
    expect(ticket.status).toBe('active')
    expect(ticket.cancelledAt).toBeNull()
    expect(ticket.refundedAmountInCents).toBeNull()
    expect(ticket.rebateReclaimedAmountInCents).toBeNull()
  })

  it('cancels an active ticket, recording status, cancelledAt, refundedAmountInCents and rebateReclaimedAmountInCents', () => {
    const ticket = makeTicket({ feesInCents: 200, rebateAmountInCents: 150, rebateBeneficiary: 'user' })

    ticket.cancel(640, CANCELLED_AT)

    expect(ticket.status).toBe('cancelled')
    expect(ticket.cancelledAt).toEqual(CANCELLED_AT)
    expect(ticket.refundedAmountInCents).toBe(640)
    expect(ticket.rebateReclaimedAmountInCents).toBe(150)
  })

  it('records rebateReclaimedAmountInCents as 0 when no rebate had been applied', () => {
    const ticket = makeTicket()
    ticket.cancel(1000, CANCELLED_AT)
    expect(ticket.rebateReclaimedAmountInCents).toBe(0)
  })

  it('throws TicketAlreadyCancelledError when cancelling an already cancelled ticket', () => {
    const ticket = makeTicket()
    ticket.cancel(0, CANCELLED_AT)

    expect(() => ticket.cancel(0, CANCELLED_AT)).toThrow(TicketAlreadyCancelledError)
  })

  it('serializes cancellation fields via toJSON', () => {
    const ticket = makeTicket({ feesInCents: 200, rebateAmountInCents: 150, rebateBeneficiary: 'organizer' })
    ticket.cancel(1000, CANCELLED_AT)

    const serialized = JSON.parse(JSON.stringify(ticket))

    expect(serialized).toMatchObject({
      id: 'ticket-1',
      eventId: 'event-1',
      userId: 'user-1',
      status: 'cancelled',
      pricePaidInCents: 1000,
      feesInCents: 200,
      rebateAmountInCents: 150,
      rebateBeneficiary: 'organizer',
      refundedAmountInCents: 1000,
      rebateReclaimedAmountInCents: 150,
    })
    expect(serialized.cancelledAt).toBe(CANCELLED_AT.toISOString())
  })
})
