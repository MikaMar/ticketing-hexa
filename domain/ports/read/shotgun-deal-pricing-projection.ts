import type { ResultAsync } from 'neverthrow';
import type { ShotgunDealPricing } from '../../entities/invoicing-item';
import type { RepositoryError } from '../../errors/repository-error';

export interface ShotgunDealPricingProjection {
  findForShotguns(shotgunIds: number[]): ResultAsync<ShotgunDealPricing[], RepositoryError>;
}
