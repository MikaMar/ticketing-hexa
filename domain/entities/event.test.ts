import { describe, it, expect } from 'vitest';
import { Event } from './event';
import { Money } from '../value-objects/money';
import { InvalidEventError } from '../errors/invalid-event-error';
import { InvalidMoneyError } from '../errors/invalid-money-error';

function makeEvent(
  overrides: Partial<{
    priceInCents: number;
    refundEnabled: boolean;
    refundPercentage: number;
  }> = {},
) {
  const { priceInCents = 1000, refundEnabled = false, refundPercentage = 0 } = overrides;

  return new Event(
    'event-1',
    'Concert',
    'org-1',
    100,
    50,
    new Date('2026-12-01'),
    Money.create(priceInCents),
    refundEnabled,
    refundPercentage,
  );
}

describe('Event', () => {
  it('throws InvalidMoneyError when priceInCents is negative', () => {
    expect(() => makeEvent({ priceInCents: -1 })).toThrow(InvalidMoneyError);
  });

  it('throws InvalidEventError when refundPercentage is negative', () => {
    expect(() => makeEvent({ refundPercentage: -1 })).toThrow(InvalidEventError);
  });

  it('throws InvalidEventError when refundPercentage exceeds 100', () => {
    expect(() => makeEvent({ refundPercentage: 101 })).toThrow(InvalidEventError);
  });

  it('defaults refundEnabled to false and refundPercentage to 0', () => {
    const event = new Event(
      'event-1',
      'Concert',
      'org-1',
      100,
      50,
      new Date('2026-12-01'),
      Money.create(1000),
    );
    expect(event.refundEnabled).toBe(false);
    expect(event.refundPercentage).toBe(0);
  });

  it('exposes the configured price and refund policy', () => {
    const event = makeEvent({ priceInCents: 2500, refundEnabled: true, refundPercentage: 80 });
    expect(event.price.amountInCents).toBe(2500);
    expect(event.refundEnabled).toBe(true);
    expect(event.refundPercentage).toBe(80);
  });
});
