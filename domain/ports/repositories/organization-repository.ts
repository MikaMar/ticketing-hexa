import type { ResultAsync } from 'neverthrow';
import type { Organization } from '../../entities/organization';
import type { RepositoryError } from '../../errors/repository-error';

export interface OrganizationRepository {
  findById(id: string): ResultAsync<Organization | null, RepositoryError>;
  save(organization: Organization): ResultAsync<void, RepositoryError>;
}
