import { Email } from '../../../../domain/value-objects/email';
import { User } from '../../../../domain/entities/user';
import { users } from '../schema';

type UserRow = typeof users.$inferSelect;

export function toDomain(row: UserRow): User {
  return new User(row.id, Email.create(row.email), row.name);
}

export function toRow(user: User) {
  return {
    id: user.id,
    email: user.email.toString(),
    name: user.name,
  };
}
