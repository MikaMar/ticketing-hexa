import { Money } from '../value-objects/money';

export class Order {
  constructor(
    public readonly id: number,
    public readonly eventId: number,
    public readonly shotgunerId: number,
    public readonly currency: string,
    private _amount: Money,
  ) {}

  get amount(): Money {
    return this._amount;
  }

  bumpAmount(fee: Money): void {
    this._amount = this._amount.add(fee);
  }
}
