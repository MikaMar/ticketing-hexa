import { DomainError } from './domain-error';

export class ShotgunUpgradePairsNotFoundError extends DomainError {
  constructor(orderId: number, newShotgunIds: number[]) {
    super(
      `Could not resolve upgrade pairs for shotguns [${newShotgunIds.join(', ')}] on order "${orderId}"`,
    );
  }
}
