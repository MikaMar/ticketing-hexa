import { ok, err, type Result } from 'neverthrow';
import type { UnitOfWork } from '../../ports/unit-of-work';
import type { OrderRepository } from '../../ports/repositories/order-repository';
import type { ShotgunRepository } from '../../ports/repositories/shotgun-repository';
import type { PaymentRepository } from '../../ports/repositories/payment-repository';
import type { InvoicingItemRepository } from '../../ports/repositories/invoicing-item-repository';
import type { ShotgunDealPricingProjection } from '../../ports/read/shotgun-deal-pricing-projection';
import type { OrderTaxContextProjection } from '../../ports/read/order-tax-context-projection';
import type { CountryVatRatesPort } from '../../ports/country-vat-rates-port';
import type { ScanCodeGenerator } from '../../ports/scan-code-generator';
import type { Clock } from '../../ports/clock';
import type { Logger } from '../../ports/logger';
import type { TicketsPdfPort } from '../../ports/tickets-pdf-port';
import type { OrderFulfillmentPort } from '../../ports/order-fulfillment-port';
import type { AfterCommitHooks } from '../../ports/after-commit-hooks';
import type { UseCase } from '../use-case';
import { RepositoryError } from '../../errors/repository-error';
import { OrderNotFoundError } from '../../errors/order-not-found-error';
import { UpgradePaymentNotFoundError } from '../../errors/upgrade-payment-not-found-error';
import { ShotgunUpgradePairsNotFoundError } from '../../errors/shotgun-upgrade-pairs-not-found-error';
import { Money } from '../../value-objects/money';
import { TicketUpgradeInvoicingPlanner } from './ticket-upgrade-invoicing-planner';
import type { Payment } from '../../entities/payment';

export interface CompleteTicketUpgradeCommand {
  orderId: number;
  newShotgunIds: number[];
  upgradePaymentId: number | null;
  paymentAmount: number;
  paymentChargeId: string | null;
}

export type CompleteTicketUpgradeError =
  | OrderNotFoundError
  | UpgradePaymentNotFoundError
  | ShotgunUpgradePairsNotFoundError
  | RepositoryError;

export interface TicketUpgradeResult {
  /** false when the upgrade payment was already settled/cancelled — idempotent no-op. */
  completed: boolean;
}

export interface TicketUpgradeTransactionContext {
  orderRepository: OrderRepository;
  shotgunRepository: ShotgunRepository;
  paymentRepository: PaymentRepository;
  invoicingItemRepository: InvoicingItemRepository;
}

export class CompleteTicketUpgradeUseCase implements UseCase<
  CompleteTicketUpgradeCommand,
  TicketUpgradeResult,
  CompleteTicketUpgradeError
> {
  constructor(
    private readonly unitOfWork: UnitOfWork<TicketUpgradeTransactionContext>,
    private readonly shotgunDealPricing: ShotgunDealPricingProjection,
    private readonly orderTaxContext: OrderTaxContextProjection,
    private readonly countryVatRates: CountryVatRatesPort,
    private readonly invoicingPlanner: TicketUpgradeInvoicingPlanner,
    private readonly scanCodeGenerator: ScanCodeGenerator,
    private readonly clock: Clock,
    private readonly ticketsPdf: TicketsPdfPort,
    private readonly fulfillment: OrderFulfillmentPort,
    private readonly afterCommit: AfterCommitHooks,
    private readonly logger: Logger,
  ) { }

  async execute(
    command: CompleteTicketUpgradeCommand,
  ): Promise<Result<TicketUpgradeResult, CompleteTicketUpgradeError>> {
    const result = await this.unitOfWork.run((tx) => this.completeUpgrade(tx, command));

    if (result.isOk() && result.value.completed) {
      this.logger.info('ticket_upgrade.completed', { orderId: command.orderId });
      await this.afterCommit.run(async () => {
        try {
          await this.ticketsPdf.deleteForOrder(command.orderId);
        } catch (error) {
          this.logger.error('ticket_upgrade.pdf_delete_failed', {
            orderId: command.orderId,
            error,
          });
        }
        try {
          await this.fulfillment.runAfterFulfill(command.orderId);
        } catch (error) {
          this.logger.error('ticket_upgrade.fulfillment_failed', {
            orderId: command.orderId,
            error,
          });
        }
      });
    } else if (result.isErr()) {
      this.logger.error('ticket_upgrade.failed', {
        orderId: command.orderId,
        reason: result.error.message,
      });
    }

    return result;
  }

  private async completeUpgrade(
    tx: TicketUpgradeTransactionContext,
    command: CompleteTicketUpgradeCommand,
  ): Promise<Result<TicketUpgradeResult, CompleteTicketUpgradeError>> {
    let payment: Payment | null = null;
    if (command.upgradePaymentId !== null) {
      const paymentResult = await tx.paymentRepository.findUpgradePayment(
        command.orderId,
        command.upgradePaymentId,
      );
      if (paymentResult.isErr()) {
        return err(paymentResult.error);
      }
      payment = paymentResult.value;
      if (!payment) {
        return err(new UpgradePaymentNotFoundError(command.upgradePaymentId));
      }

      if (!payment.isScheduled()) {
        this.logger.info('ticket_upgrade.payment_not_scheduled_skipping', {
          paymentId: payment.id,
          status: payment.status,
        });
        return ok({ completed: false });
      }
    }

    const upgradesPairsResult = await tx.shotgunRepository.findUpgradePairs(
      command.newShotgunIds,
      command.orderId,
    );
    if (upgradesPairsResult.isErr()) {
      return err(upgradesPairsResult.error);
    }
    const upgradesPairs = upgradesPairsResult.value;
    if (upgradesPairs.length !== command.newShotgunIds.length) {
      return err(new ShotgunUpgradePairsNotFoundError(command.orderId, command.newShotgunIds));
    }

    const now = this.clock.now();

    if (payment) {
      payment.settle(command.paymentChargeId);
      const savePaymentResult = await tx.paymentRepository.save(payment);
      if (savePaymentResult.isErr()) {
        return err(savePaymentResult.error);
      }
    }

    for (const { newShotgun } of upgradesPairs) {
      newShotgun.capture(this.scanCodeGenerator.generate(), now);
    }
    const saveNewResult = await tx.shotgunRepository.saveMany(
      upgradesPairs.map((p) => p.newShotgun),
    );
    if (saveNewResult.isErr()) {
      return err(saveNewResult.error);
    }

    for (const { oldShotgun } of upgradesPairs) {
      oldShotgun.retireForUpgrade(now);
    }
    const saveOldResult = await tx.shotgunRepository.saveMany(
      upgradesPairs.map((p) => p.oldShotgun),
    );
    if (saveOldResult.isErr()) {
      return err(saveOldResult.error);
    }

    const orderResult = await tx.orderRepository.findById(command.orderId);
    if (orderResult.isErr()) {
      return err(orderResult.error);
    }
    const order = orderResult.value;
    if (!order) {
      return err(new OrderNotFoundError(command.orderId));
    }

    order.bumpAmount(Money.create(command.paymentAmount));
    const saveOrderResult = await tx.orderRepository.save(order);
    if (saveOrderResult.isErr()) {
      return err(saveOrderResult.error);
    }

    const oldShotgunIds = upgradesPairs.map((p) => p.oldShotgun.id);
    const newShotgunIds = upgradesPairs.map((p) => p.newShotgun.id);

    const oldItemsResult = await tx.invoicingItemRepository.findReversibleItemsForShotguns(
      command.orderId,
      oldShotgunIds,
    );
    if (oldItemsResult.isErr()) {
      return err(oldItemsResult.error);
    }

    const newPricingResult = await this.shotgunDealPricing.findForShotguns(newShotgunIds);
    if (newPricingResult.isErr()) {
      return err(newPricingResult.error);
    }

    const taxContextResult = await this.orderTaxContext.findByOrderId(command.orderId);
    if (taxContextResult.isErr()) {
      return err(taxContextResult.error);
    }
    const taxContext = taxContextResult.value;
    if (!taxContext) {
      return err(new OrderNotFoundError(command.orderId));
    }

    const vatRatesResult = await this.countryVatRates.getRates(
      taxContext.connectedAccountCountryIso2,
    );
    if (vatRatesResult.isErr()) {
      return err(vatRatesResult.error);
    }

    const items = this.invoicingPlanner.plan(
      { orderId: order.id, eventId: order.eventId, currency: order.currency },
      oldItemsResult.value,
      newPricingResult.value,
      { b2bVat: vatRatesResult.value.b2bVat, b2cVat: taxContext.b2cVatRate },
      now,
    );

    if (items.length > 0) {
      const saveItemsResult = await tx.invoicingItemRepository.saveMany(items);
      if (saveItemsResult.isErr()) {
        return err(saveItemsResult.error);
      }
    }

    return ok({ completed: true });
  }
}
