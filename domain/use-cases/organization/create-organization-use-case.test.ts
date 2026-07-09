import { describe, it, expect, beforeEach } from 'vitest';
import { okAsync, type ResultAsync } from 'neverthrow';
import { CreateOrganizationUseCase } from './create-organization-use-case';
import { Organization } from '../../entities/organization';
import type { OrganizationRepository } from '../../ports/repositories/organization-repository';
import type { RepositoryError } from '../../errors/repository-error';

class InMemoryOrganizationRepository implements OrganizationRepository {
  private store = new Map<string, Organization>();
  findById(id: string): ResultAsync<Organization | null, RepositoryError> {
    return okAsync(this.store.get(id) ?? null);
  }
  save(organization: Organization): ResultAsync<void, RepositoryError> {
    this.store.set(organization.id, organization);
    return okAsync(undefined);
  }
}

const FIXED_ORGANIZATION_ID = 'org-id-1';
const fixedIdGenerator = { generate: () => FIXED_ORGANIZATION_ID };

describe('CreateOrganizationUseCase', () => {
  let organizationRepository: InMemoryOrganizationRepository;
  let createOrganizationUseCase: CreateOrganizationUseCase;

  beforeEach(() => {
    organizationRepository = new InMemoryOrganizationRepository();
    createOrganizationUseCase = new CreateOrganizationUseCase(
      organizationRepository,
      fixedIdGenerator,
    );
  });

  it('creates an organization with a generated id and the given name', async () => {
    const result = await createOrganizationUseCase.execute({ name: 'Shotgun' });

    const organization = result._unsafeUnwrap();
    expect(organization.id).toBe(FIXED_ORGANIZATION_ID);
    expect(organization.name).toBe('Shotgun');
  });

  it('persists the created organization', async () => {
    await createOrganizationUseCase.execute({ name: 'Shotgun' });

    const persistedOrganizationResult =
      await organizationRepository.findById(FIXED_ORGANIZATION_ID);
    expect(persistedOrganizationResult._unsafeUnwrap()?.name).toBe('Shotgun');
  });
});
