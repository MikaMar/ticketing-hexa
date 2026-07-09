import { InvoicingItem, type ShotgunDealPricing } from '../../entities/invoicing-item';

export interface TicketUpgradeInvoicingPlan {
  orderId: number;
  eventId: number;
  currency: string;
}

/**
 * Pure domain service: reverses the old shotguns' invoiced services and
 * builds the sale services for the new ones. No I/O — takes already-read
 * data and returns records to persist, so it's unit-testable without a DB.
 */
export class TicketUpgradeInvoicingPlanner {
  plan(
    order: TicketUpgradeInvoicingPlan,
    oldItems: InvoicingItem[],
    newShotguns: ShotgunDealPricing[],
    vatRates: { b2bVat: number; b2cVat: number },
    now: Date,
  ): InvoicingItem[] {
    const reversals = oldItems
      .map((item) => InvoicingItem.reversalOf(item, now))
      .filter((item): item is InvoicingItem => item !== null);

    const sales = newShotguns.flatMap((shotgun) => {
      const vatRate = shotgun.target === 'b2b' ? vatRates.b2bVat : vatRates.b2cVat;
      return InvoicingItem.saleFor(order, shotgun, vatRate, now);
    });

    return [...reversals, ...sales];
  }
}
