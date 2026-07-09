import { DomainError } from './domain-error';

export class ShotgunAlreadyUpgradedError extends DomainError {
  constructor(shotgunId: number) {
    super(`Shotgun "${shotgunId}" has already been upgraded`);
  }
}
