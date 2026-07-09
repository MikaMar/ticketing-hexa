import { describe, it, expect } from 'vitest';
import { Email } from './email';
import { InvalidEmailError } from '../errors/invalid-email-error';

describe('Email', () => {
  it('creates a valid email in lowercase', () => {
    const email = Email.create('Alice@Example.COM');
    expect(email.toString()).toBe('alice@example.com');
  });

  it('trims whitespace', () => {
    const email = Email.create('  alice@example.com  ');
    expect(email.toString()).toBe('alice@example.com');
  });

  it('throws InvalidEmailError for missing @', () => {
    expect(() => Email.create('notanemail')).toThrow(InvalidEmailError);
  });

  it('throws InvalidEmailError for empty string', () => {
    expect(() => Email.create('')).toThrow(InvalidEmailError);
  });

  it('considers two identical emails equal', () => {
    expect(Email.create('alice@example.com').equals(Email.create('ALICE@EXAMPLE.COM'))).toBe(true);
  });
});
