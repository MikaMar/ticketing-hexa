import { describe, it, expect } from 'vitest'
import { Event } from '../Event'
import { InvalidEventError } from '../../errors/InvalidEventError'

function makeEvent(overrides: Partial<{
  priceInCents: number
  refundEnabled: boolean
  refundPercentage: number
}> = {}) {
  const {
    priceInCents = 1000,
    refundEnabled = false,
    refundPercentage = 0,
  } = overrides

  return new Event('event-1', 'Concert', 'org-1', 100, 50, new Date('2026-12-01'), priceInCents, refundEnabled, refundPercentage)
}

describe('Event', () => {
  it('throws InvalidEventError when priceInCents is negative', () => {
    expect(() => makeEvent({ priceInCents: -1 })).toThrow(InvalidEventError)
  })

  it('throws InvalidEventError when refundPercentage is negative', () => {
    expect(() => makeEvent({ refundPercentage: -1 })).toThrow(InvalidEventError)
  })

  it('throws InvalidEventError when refundPercentage exceeds 100', () => {
    expect(() => makeEvent({ refundPercentage: 101 })).toThrow(InvalidEventError)
  })

  it('defaults refundEnabled to false and refundPercentage to 0', () => {
    const event = new Event('event-1', 'Concert', 'org-1', 100, 50, new Date('2026-12-01'), 1000)
    expect(event.refundEnabled).toBe(false)
    expect(event.refundPercentage).toBe(0)
  })

  it('exposes the configured price and refund policy', () => {
    const event = makeEvent({ priceInCents: 2500, refundEnabled: true, refundPercentage: 80 })
    expect(event.priceInCents).toBe(2500)
    expect(event.refundEnabled).toBe(true)
    expect(event.refundPercentage).toBe(80)
  })
})
