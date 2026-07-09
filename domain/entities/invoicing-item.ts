export type InvoicingItemService =
  | 'online_ticket'
  | 'user_fees'
  | 'organizer_fees'
  | 'rebate_organizer_fees'
  | 'refund_online_ticket'
  | 'refund_user_fees'
  | 'refund_organizer_fees'
  | 'refund_rebate_organizer_fees';

export interface ShotgunDealPricing {
  shotgunId: number;
  dealId: number;
  dealerId: number;
  price: number;
  organizerFees: number;
  userFees: number;
  rebateOnOrganizerFees: number;
  target: 'b2b' | 'b2c';
}

const REFUNDED_SERVICE_OPPOSITES: Partial<Record<InvoicingItemService, InvoicingItemService>> = {
  online_ticket: 'refund_online_ticket',
  user_fees: 'refund_user_fees',
  organizer_fees: 'refund_organizer_fees',
  rebate_organizer_fees: 'refund_rebate_organizer_fees',
};

/**
 * price/vat are signed cents: reversal items carry a negative amount by
 * design, so Money's non-negative invariant deliberately does not apply here.
 */
export class InvoicingItem {
  private constructor(
    public readonly service: InvoicingItemService,
    public readonly orderId: number,
    public readonly shotgunId: number,
    public readonly eventId: number,
    public readonly organizerId: number,
    public readonly currency: string,
    public readonly dealId: number,
    public readonly price: number,
    public readonly vatRate: number,
    public readonly vat: number,
    public readonly transactionDate: Date,
  ) {}

  static create(fields: {
    service: InvoicingItemService;
    orderId: number;
    shotgunId: number;
    eventId: number;
    organizerId: number;
    currency: string;
    dealId: number;
    price: number;
    vatRate: number;
    vat: number;
    transactionDate: Date;
  }): InvoicingItem {
    return new InvoicingItem(
      fields.service,
      fields.orderId,
      fields.shotgunId,
      fields.eventId,
      fields.organizerId,
      fields.currency,
      fields.dealId,
      fields.price,
      fields.vatRate,
      fields.vat,
      fields.transactionDate,
    );
  }

  /** Reverses a previously invoiced service — only defined for the 4 sale services above. */
  static reversalOf(original: InvoicingItem, now: Date): InvoicingItem | null {
    const opposite = REFUNDED_SERVICE_OPPOSITES[original.service];
    if (!opposite) {
      return null;
    }
    return new InvoicingItem(
      opposite,
      original.orderId,
      original.shotgunId,
      original.eventId,
      original.organizerId,
      original.currency,
      original.dealId,
      -original.price,
      original.vatRate,
      -original.vat,
      now,
    );
  }

  static saleFor(
    order: { orderId: number; eventId: number; currency: string },
    shotgun: ShotgunDealPricing,
    vatRate: number,
    now: Date,
  ): InvoicingItem[] {
    const vatFor = (amount: number) => Math.round(amount * vatRate);
    const line = (service: InvoicingItemService, price: number) =>
      InvoicingItem.create({
        service,
        orderId: order.orderId,
        shotgunId: shotgun.shotgunId,
        eventId: order.eventId,
        organizerId: shotgun.dealerId,
        currency: order.currency,
        dealId: shotgun.dealId,
        price,
        vatRate,
        vat: vatFor(price),
        transactionDate: now,
      });

    const items = [line('online_ticket', shotgun.price)];
    if (shotgun.userFees > 0) {
      items.push(line('user_fees', shotgun.userFees));
    }
    if (shotgun.organizerFees > 0) {
      items.push(line('organizer_fees', shotgun.organizerFees));
    }
    if (shotgun.rebateOnOrganizerFees > 0) {
      items.push(line('rebate_organizer_fees', -shotgun.rebateOnOrganizerFees));
    }
    return items;
  }
}
