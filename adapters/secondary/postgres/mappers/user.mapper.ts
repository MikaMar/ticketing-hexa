import { Email } from '../../../../domain/value-objects/Email'
import { User } from '../../../../domain/entities/User'
import { users } from '../schema'

type UserRow = typeof users.$inferSelect

export function toDomain(row: UserRow): User {
  return new User(row.id, Email.create(row.email), row.name)
}

export function toRow(user: User) {
  return {
    id: user.id,
    email: user.email.toString(),
    name: user.name,
  }
}
