import type { ResultAsync } from 'neverthrow';
import type { Shotgun } from '../../entities/shotgun';
import type { RepositoryError } from '../../errors/repository-error';

export interface ShotgunUpgradePair {
  newShotgun: Shotgun;
  oldShotgun: Shotgun;
}

/**
 * Finding upgrade pairs (new shotgun -> the old shotgun it replaces) stays on
 * this repository rather than becoming a projection: it's a self-join within
 * a single entity type (Shotgun <-> Shotgun), the same kind of query as
 * `TicketRepository.findByEventIdAndUserId` in the ticket module.
 */
export interface ShotgunRepository {
  findUpgradePairs(
    newShotgunIds: number[],
    orderId: number,
  ): ResultAsync<ShotgunUpgradePair[], RepositoryError>;
  saveMany(shotguns: Shotgun[]): ResultAsync<void, RepositoryError>;
}
