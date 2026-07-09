import { describe, it, expect, beforeEach } from 'vitest';
import { okAsync, type ResultAsync } from 'neverthrow';
import { GetOrganizationUseCase } from './get-organization-use-case';
import { Organization } from '../../entities/organization';
import type { OrganizationRepository } from '../../ports/repositories/organization-repository';
import type { RepositoryError } from '../../errors/repository-error';
import { OrganizationNotFoundError } from '../../errors/organization-not-found-error';

class InMemoryOrganizationRepository implements OrganizationRepository {
  private store = new Map<string, Organization>();
  seed(organization: Organization) {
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

describe('GetOrganizationUseCase', () => {
  let organizationRepository: InMemoryOrganizationRepository;
  let getOrganizationUseCase: GetOrganizationUseCase;

  beforeEach(() => {
    organizationRepository = new InMemoryOrganizationRepository();
    getOrganizationUseCase = new GetOrganizationUseCase(organizationRepository);
  });

  it('returns the organization when it exists', async () => {
    organizationRepository.seed(new Organization('org-1', 'Shotgun'));

    const result = await getOrganizationUseCase.execute({ organizationId: 'org-1' });

    const organization = result._unsafeUnwrap();
    expect(organization.id).toBe('org-1');
    expect(organization.name).toBe('Shotgun');
  });

  it('returns an error result with OrganizationNotFoundError when the organization does not exist', async () => {
    const result = await getOrganizationUseCase.execute({ organizationId: 'unknown-org' });

    expect(result._unsafeUnwrapErr()).toBeInstanceOf(OrganizationNotFoundError);
  });
});
