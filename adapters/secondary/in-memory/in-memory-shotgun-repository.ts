import { okAsync, type ResultAsync } from 'neverthrow';
import type {
  ShotgunRepository,
  ShotgunUpgradePair,
} from '../../../domain/ports/repositories/shotgun-repository';
import { Shotgun } from '../../../domain/entities/shotgun';
import type { RepositoryError } from '../../../domain/errors/repository-error';
import { cloneEntity } from './clone-entity';

export class InMemoryShotgunRepository implements ShotgunRepository {
  private store = new Map<number, Shotgun>();

  seed(shotgun: Shotgun): void {
    this.store.set(shotgun.id, cloneEntity(shotgun));
  }

  findUpgradePairs(
    newShotgunIds: number[],
    orderId: number,
  ): ResultAsync<ShotgunUpgradePair[], RepositoryError> {
    const pairs: ShotgunUpgradePair[] = [];
    for (const id of newShotgunIds) {
      const newShotgun = this.store.get(id);
      if (
        !newShotgun ||
        newShotgun.orderId !== orderId ||
        newShotgun.upgradeOriginShotgunId === null
      ) {
        continue;
      }
      const oldShotgun = this.store.get(newShotgun.upgradeOriginShotgunId);
      if (!oldShotgun || oldShotgun.dealUpgradedAt !== null) {
        continue;
      }
      pairs.push({ newShotgun: cloneEntity(newShotgun), oldShotgun: cloneEntity(oldShotgun) });
    }
    return okAsync(pairs);
  }

  saveMany(shotguns: Shotgun[]): ResultAsync<void, RepositoryError> {
    for (const shotgun of shotguns) {
      this.store.set(shotgun.id, cloneEntity(shotgun));
    }
    return okAsync(undefined);
  }

  snapshot(): Map<number, Shotgun> {
    return new Map(this.store);
  }

  restore(snapshot: Map<number, Shotgun>): void {
    this.store = snapshot;
  }
}
