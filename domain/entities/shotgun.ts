import { ShotgunAlreadyUpgradedError } from '../errors/shotgun-already-upgraded-error';

export class Shotgun {
  constructor(
    public readonly id: number,
    public readonly orderId: number,
    public readonly dealId: number,
    public readonly upgradeOriginShotgunId: number | null,
    private _capturedAt: Date | null,
    private _scanCode: string | null,
    private _dealUpgradedAt: Date | null,
    private _quantity: number,
  ) {}

  get capturedAt(): Date | null {
    return this._capturedAt;
  }

  get scanCode(): string | null {
    return this._scanCode;
  }

  get dealUpgradedAt(): Date | null {
    return this._dealUpgradedAt;
  }

  get quantity(): number {
    return this._quantity;
  }

  capture(scanCode: string, now: Date): void {
    this._capturedAt = now;
    this._scanCode = scanCode;
  }

  /** Retires the original shotgun once its replacement has been captured. */
  retireForUpgrade(now: Date): void {
    if (this._dealUpgradedAt) {
      throw new ShotgunAlreadyUpgradedError(this.id);
    }
    this._dealUpgradedAt = now;
    this._quantity = 0;
  }
}
