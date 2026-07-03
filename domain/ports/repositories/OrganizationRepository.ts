import type { ResultAsync } from 'neverthrow'
import type { Organization } from '../../entities/Organization'
import type { RepositoryError } from '../../errors/RepositoryError'

export interface OrganizationRepository {
  findById(id: string): ResultAsync<Organization | null, RepositoryError>
  save(organization: Organization): ResultAsync<void, RepositoryError>
}
