import { eq } from 'drizzle-orm'
import { ResultAsync } from 'neverthrow'
import type { UserRepository } from '../../../domain/ports/repositories/UserRepository'
import { User } from '../../../domain/entities/User'
import { RepositoryError } from '../../../domain/errors/RepositoryError'
import type { DrizzleDb } from './client'
import { users } from './schema'
import { toDomain } from './mappers/user.mapper'
import { describeCause } from './describeCause'

export class DrizzleUserRepository implements UserRepository {
  constructor(private readonly db: DrizzleDb) {}

  findById(id: string): ResultAsync<User | null, RepositoryError> {
    return ResultAsync.fromPromise(
      this.db.select().from(users).where(eq(users.id, id)).limit(1),
      cause => new RepositoryError(`Failed to find user ${id}: ${describeCause(cause)}`),
    ).map(rows => (rows[0] ? toDomain(rows[0]) : null))
  }
}
