import { describe, it, expect, beforeEach } from 'vitest'
import { GetOrganizationUseCase } from '../GetOrganizationUseCase'
import { Organization } from '../../../entities/Organization'
import type { OrganizationRepository } from '../../../ports/OrganizationRepository'
import { OrganizationNotFoundError } from '../../../errors/OrganizationNotFoundError'

class InMemoryOrganizationRepository implements OrganizationRepository {
  private store = new Map<string, Organization>()
  seed(organization: Organization) { this.store.set(organization.id, organization) }
  async findById(id: string) { return this.store.get(id) ?? null }
  async save(organization: Organization) { this.store.set(organization.id, organization) }
}

describe('GetOrganizationUseCase', () => {
  let organizationRepository: InMemoryOrganizationRepository
  let getOrganizationUseCase: GetOrganizationUseCase

  beforeEach(() => {
    organizationRepository = new InMemoryOrganizationRepository()
    getOrganizationUseCase = new GetOrganizationUseCase(organizationRepository)
  })

  it('returns the organization when it exists', async () => {
    organizationRepository.seed(new Organization('org-1', 'Shotgun'))

    const organization = await getOrganizationUseCase.execute({ organizationId: 'org-1' })

    expect(organization.id).toBe('org-1')
    expect(organization.name).toBe('Shotgun')
  })

  it('throws OrganizationNotFoundError when the organization does not exist', async () => {
    await expect(getOrganizationUseCase.execute({ organizationId: 'unknown-org' }))
      .rejects.toThrow(OrganizationNotFoundError)
  })
})
