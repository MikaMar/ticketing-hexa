import { okAsync, type ResultAsync } from 'neverthrow';
import type { ShotgunDealPricingProjection } from '../../../domain/ports/read/shotgun-deal-pricing-projection';
import type { ShotgunDealPricing } from '../../../domain/entities/invoicing-item';
import type { RepositoryError } from '../../../domain/errors/repository-error';

export class InMemoryShotgunDealPricingProjection implements ShotgunDealPricingProjection {
  private rows = new Map<number, ShotgunDealPricing>();

  seed(row: ShotgunDealPricing): void {
    this.rows.set(row.shotgunId, row);
  }

  findForShotguns(shotgunIds: number[]): ResultAsync<ShotgunDealPricing[], RepositoryError> {
    const rows = shotgunIds
      .map((id) => this.rows.get(id))
      .filter((row): row is ShotgunDealPricing => row !== undefined);
    return okAsync(rows);
  }
}
