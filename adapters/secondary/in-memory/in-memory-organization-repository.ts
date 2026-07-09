import { okAsync, type ResultAsync } from 'neverthrow';
import type { OrganizationRepository } from '../../../domain/ports/repositories/organization-repository';
import type { Organization } from '../../../domain/entities/organization';
import type { RepositoryError } from '../../../domain/errors/repository-error';

export class InMemoryOrganizationRepository implements OrganizationRepository {
  private store = new Map<string, Organization>();

  seed(organization: Organization): void {
    this.store.set(organization.id, organization);
  }

  findById(id: string): ResultAsync<Organization | null, RepositoryError> {
    return okAsync(this.store.get(id) ?? null);
  }

  save(organization: Organization): ResultAsync<void, RepositoryError> {
    this.store.set(organization.id, organization);
    return okAsync(undefined);
  }
}
