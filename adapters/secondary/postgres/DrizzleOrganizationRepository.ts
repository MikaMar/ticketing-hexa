import { eq } from 'drizzle-orm'
import { ResultAsync } from 'neverthrow'
import type { OrganizationRepository } from '../../../domain/ports/repositories/OrganizationRepository'
import { Organization } from '../../../domain/entities/Organization'
import { RepositoryError } from '../../../domain/errors/RepositoryError'
import type { DrizzleDb } from './client'
import { organizations } from './schema'
import { toDomain, toRow } from './mappers/organization.mapper'
import { describeCause } from './describeCause'

export class DrizzleOrganizationRepository implements OrganizationRepository {
  constructor(private readonly db: DrizzleDb) {}

  findById(id: string): ResultAsync<Organization | null, RepositoryError> {
    return ResultAsync.fromPromise(
      this.db.select().from(organizations).where(eq(organizations.id, id)).limit(1),
      cause => new RepositoryError(`Failed to find organization ${id}: ${describeCause(cause)}`),
    ).map(rows => (rows[0] ? toDomain(rows[0]) : null))
  }

  save(organization: Organization): ResultAsync<void, RepositoryError> {
    const row = toRow(organization)
    return ResultAsync.fromPromise(
      this.db.insert(organizations).values(row).onConflictDoUpdate({ target: organizations.id, set: row }).then(() => undefined),
      cause => new RepositoryError(`Failed to save organization ${organization.id}: ${describeCause(cause)}`),
    )
  }
}
