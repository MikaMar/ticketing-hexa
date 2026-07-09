import { describe, it, expect, beforeEach } from 'vitest';
import { CompleteTicketUpgradeUseCase } from './complete-ticket-upgrade-use-case';
import { TicketUpgradeInvoicingPlanner } from './ticket-upgrade-invoicing-planner';
import { Order } from '../../entities/order';
import { Shotgun } from '../../entities/shotgun';
import { Payment } from '../../entities/payment';
import { InvoicingItem } from '../../entities/invoicing-item';
import { Money } from '../../value-objects/money';
import { UpgradePaymentNotFoundError } from '../../errors/upgrade-payment-not-found-error';
import { ShotgunUpgradePairsNotFoundError } from '../../errors/shotgun-upgrade-pairs-not-found-error';
import { InMemoryOrderRepository } from '../../../adapters/secondary/in-memory/in-memory-order-repository';
import { InMemoryShotgunRepository } from '../../../adapters/secondary/in-memory/in-memory-shotgun-repository';
import { InMemoryPaymentRepository } from '../../../adapters/secondary/in-memory/in-memory-payment-repository';
import { InMemoryInvoicingItemRepository } from '../../../adapters/secondary/in-memory/in-memory-invoicing-item-repository';
import { InMemoryShotgunDealPricingProjection } from '../../../adapters/secondary/in-memory/in-memory-shotgun-deal-pricing-projection';
import { InMemoryOrderTaxContextProjection } from '../../../adapters/secondary/in-memory/in-memory-order-tax-context-projection';
import { InMemoryCountryVatRates } from '../../../adapters/secondary/in-memory/in-memory-country-vat-rates';
import { createInMemoryUnitOfWork } from '../../../adapters/secondary/in-memory/in-memory-unit-of-work';
import { InMemoryLogger } from '../../../adapters/secondary/in-memory/in-memory-logger';

const FIXED_DATE = new Date('2026-01-01T00:00:00Z');
const fixedClock = { now: () => FIXED_DATE };

function makeOrder(amountInCents = 5000) {
  return new Order(1, 10, 100, 'EUR', Money.create(amountInCents));
}

function makeOldShotgun() {
  return new Shotgun(1, 1, 1, null, FIXED_DATE, 'OLD-CODE', null, 1);
}

function makeNewShotgun() {
  return new Shotgun(2, 1, 2, 1, null, null, null, 1);
}

function makePayment(status: 'scheduled' | 'completed' | 'cancelled' = 'scheduled') {
  return new Payment(1, 1, 'ticket_upgrade', status, null);
}

function makeOldInvoicingItem() {
  return InvoicingItem.create({
    service: 'online_ticket',
    orderId: 1,
    shotgunId: 1,
    eventId: 10,
    organizerId: 150,
    currency: 'EUR',
    dealId: 1,
    price: 2500,
    vatRate: 0.2,
    vat: 500,
    transactionDate: FIXED_DATE,
  });
}

describe('CompleteTicketUpgradeUseCase', () => {
  let orderRepository: InMemoryOrderRepository;
  let shotgunRepository: InMemoryShotgunRepository;
  let paymentRepository: InMemoryPaymentRepository;
  let invoicingItemRepository: InMemoryInvoicingItemRepository;
  let shotgunDealPricing: InMemoryShotgunDealPricingProjection;
  let orderTaxContext: InMemoryOrderTaxContextProjection;
  let countryVatRates: InMemoryCountryVatRates;
  let ticketsPdfCalls: number[];
  let fulfillmentCalls: number[];
  let useCase: CompleteTicketUpgradeUseCase;

  beforeEach(() => {
    orderRepository = new InMemoryOrderRepository();
    shotgunRepository = new InMemoryShotgunRepository();
    paymentRepository = new InMemoryPaymentRepository();
    invoicingItemRepository = new InMemoryInvoicingItemRepository();
    shotgunDealPricing = new InMemoryShotgunDealPricingProjection();
    orderTaxContext = new InMemoryOrderTaxContextProjection();
    countryVatRates = new InMemoryCountryVatRates();
    ticketsPdfCalls = [];
    fulfillmentCalls = [];

    orderRepository.seed(makeOrder());
    shotgunRepository.seed(makeOldShotgun());
    shotgunRepository.seed(makeNewShotgun());
    shotgunDealPricing.seed({
      shotgunId: 2,
      dealId: 2,
      dealerId: 200,
      price: 3000,
      organizerFees: 300,
      userFees: 200,
      rebateOnOrganizerFees: 0,
      target: 'b2c',
    });
    orderTaxContext.seed({
      orderId: 1,
      eventId: 10,
      shotgunerId: 100,
      currency: 'EUR',
      connectedAccountCountryIso2: 'FR',
      b2cVatRate: 0.2,
    });
    countryVatRates.seed('FR', { b2bVat: 0.2, b2cVat: 0.2 });

    const unitOfWork = createInMemoryUnitOfWork({
      orderRepository,
      shotgunRepository,
      paymentRepository,
      invoicingItemRepository,
    });

    useCase = new CompleteTicketUpgradeUseCase(
      unitOfWork,
      shotgunDealPricing,
      orderTaxContext,
      countryVatRates,
      new TicketUpgradeInvoicingPlanner(),
      { generate: () => 'NEW-CODE' },
      fixedClock,
      {
        deleteForOrder: async (orderId) => {
          ticketsPdfCalls.push(orderId);
        },
      },
      {
        runAfterFulfill: async (orderId) => {
          fulfillmentCalls.push(orderId);
        },
      },
      {
        run: async (fn) => {
          await fn();
        },
      },
      new InMemoryLogger(),
    );
  });

  it('completes a free upgrade (no payment): captures the new shotgun and retires the old one', async () => {
    invoicingItemRepository.seed(makeOldInvoicingItem());

    const result = await useCase.execute({
      orderId: 1,
      newShotgunIds: [2],
      upgradePaymentId: null,
      paymentAmount: 0,
      paymentChargeId: null,
    });

    expect(result._unsafeUnwrap()).toEqual({ completed: true });

    const newShotgun = (await shotgunRepository.findUpgradePairs([2], 1))._unsafeUnwrap();
    expect(newShotgun).toEqual([]);

    const order = (await orderRepository.findById(1))._unsafeUnwrap();
    expect(order?.amount.amountInCents).toBe(5000);
  });

  it('settles the scheduled payment, bumps the order amount, and reverses+recreates invoicing items', async () => {
    paymentRepository.seed(makePayment('scheduled'));
    invoicingItemRepository.seed(makeOldInvoicingItem());

    const result = await useCase.execute({
      orderId: 1,
      newShotgunIds: [2],
      upgradePaymentId: 1,
      paymentAmount: 1000,
      paymentChargeId: 'ch_123',
    });

    expect(result._unsafeUnwrap()).toEqual({ completed: true });

    const payment = (await paymentRepository.findUpgradePayment(1, 1))._unsafeUnwrap();
    expect(payment?.status).toBe('completed');
    expect(payment?.stripeId).toBe('ch_123');

    const order = (await orderRepository.findById(1))._unsafeUnwrap();
    expect(order?.amount.amountInCents).toBe(6000);

    const items = invoicingItemRepository.all();
    // reversal of the old "online_ticket" item + sale items for the new shotgun
    expect(items.some((i) => i.service === 'refund_online_ticket' && i.price === -2500)).toBe(true);
    expect(items.some((i) => i.service === 'online_ticket' && i.price === 3000)).toBe(true);
    expect(items.some((i) => i.service === 'user_fees' && i.price === 200)).toBe(true);
    expect(items.some((i) => i.service === 'organizer_fees' && i.price === 300)).toBe(true);

    expect(ticketsPdfCalls).toEqual([1]);
    expect(fulfillmentCalls).toEqual([1]);
  });

  it('is idempotent: a payment that is no longer scheduled is skipped without mutating anything', async () => {
    paymentRepository.seed(makePayment('completed'));

    const result = await useCase.execute({
      orderId: 1,
      newShotgunIds: [2],
      upgradePaymentId: 1,
      paymentAmount: 1000,
      paymentChargeId: 'ch_123',
    });

    expect(result._unsafeUnwrap()).toEqual({ completed: false });

    const order = (await orderRepository.findById(1))._unsafeUnwrap();
    expect(order?.amount.amountInCents).toBe(5000);
    expect(ticketsPdfCalls).toEqual([]);
    expect(fulfillmentCalls).toEqual([]);
  });

  it('returns UpgradePaymentNotFoundError when the payment does not exist', async () => {
    const result = await useCase.execute({
      orderId: 1,
      newShotgunIds: [2],
      upgradePaymentId: 999,
      paymentAmount: 1000,
      paymentChargeId: 'ch_123',
    });

    expect(result._unsafeUnwrapErr()).toBeInstanceOf(UpgradePaymentNotFoundError);
  });

  it('returns ShotgunUpgradePairsNotFoundError when a requested shotgun has no resolvable upgrade origin', async () => {
    const result = await useCase.execute({
      orderId: 1,
      newShotgunIds: [999],
      upgradePaymentId: null,
      paymentAmount: 0,
      paymentChargeId: null,
    });

    expect(result._unsafeUnwrapErr()).toBeInstanceOf(ShotgunUpgradePairsNotFoundError);
  });
});
