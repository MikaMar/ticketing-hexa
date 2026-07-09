import { describe, it, expect } from 'vitest';
import { Refund } from './refund';
import { InvalidRefundError } from '../errors/invalid-refund-error';

const CREATED_AT = new Date('2026-01-05T00:00:00Z');

describe('Refund', () => {
  it('throws InvalidRefundError when amountInCents is negative', () => {
    expect(() => new Refund('refund-1', 'ticket-1', 'cancellation', -1, 0, CREATED_AT)).toThrow(
      InvalidRefundError,
    );
  });

  it('throws InvalidRefundError when rebateReclaimedAmountInCents is negative', () => {
    expect(() => new Refund('refund-1', 'ticket-1', 'cancellation', 100, -1, CREATED_AT)).toThrow(
      InvalidRefundError,
    );
  });

  it('exposes the refund details', () => {
    const refund = new Refund('refund-1', 'ticket-1', 'cancellation', 800, 150, CREATED_AT);

    expect(refund.id).toBe('refund-1');
    expect(refund.ticketId).toBe('ticket-1');
    expect(refund.reason).toBe('cancellation');
    expect(refund.amountInCents).toBe(800);
    expect(refund.rebateReclaimedAmountInCents).toBe(150);
    expect(refund.createdAt).toEqual(CREATED_AT);
  });
});
