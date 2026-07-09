import { InvalidMoneyError } from '../errors/invalid-money-error';

export class Money {
  private constructor(private readonly amountInCentsValue: number) {}

  static create(amountInCents: number): Money {
    if (!Number.isInteger(amountInCents) || amountInCents < 0) {
      throw new InvalidMoneyError(amountInCents);
    }
    return new Money(amountInCents);
  }

  get amountInCents(): number {
    return this.amountInCentsValue;
  }

  isFree(): boolean {
    return this.amountInCentsValue === 0;
  }

  equals(other: Money): boolean {
    return this.amountInCentsValue === other.amountInCentsValue;
  }

  add(other: Money): Money {
    return Money.create(this.amountInCentsValue + other.amountInCentsValue);
  }
}
