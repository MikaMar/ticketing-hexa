import { InvalidEmailError } from '../errors/invalid-email-error';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export class Email {
  private constructor(private readonly rawValue: string) {}

  static create(rawValue: string): Email {
    const trimmed = rawValue.trim().toLowerCase();
    if (!EMAIL_REGEX.test(trimmed)) {
      throw new InvalidEmailError(rawValue);
    }
    return new Email(trimmed);
  }

  toString(): string {
    return this.rawValue;
  }

  equals(other: Email): boolean {
    return this.rawValue === other.rawValue;
  }
}
