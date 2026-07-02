import { describe, it, expect, beforeEach } from 'vitest'
import { CreateOrganizationUseCase } from '../CreateOrganizationUseCase'
import { Organization } from '../../../entities/Organization'
import type { OrganizationRepository } from '../../../ports/OrganizationRepository'

class InMemoryOrganizationRepository implements OrganizationRepository {
  private store = new Map<string, Organization>()
  async findById(id: string) { return this.store.get(id) ?? null }
  async save(organization: Organization) { this.store.set(organization.id, organization) }
}

const FIXED_ORGANIZATION_ID = 'org-id-1'
const fixedIdGenerator = { generate: () => FIXED_ORGANIZATION_ID }

describe('CreateOrganizationUseCase', () => {
  let organizationRepository: InMemoryOrganizationRepository
  let createOrganizationUseCase: CreateOrganizationUseCase

  beforeEach(() => {
    organizationRepository = new InMemoryOrganizationRepository()
    createOrganizationUseCase = new CreateOrganizationUseCase(organizationRepository, fixedIdGenerator)
  })

  it('creates an organization with a generated id and the given name', async () => {
    const organization = await createOrganizationUseCase.execute({ name: 'Shotgun' })

    expect(organization.id).toBe(FIXED_ORGANIZATION_ID)
    expect(organization.name).toBe('Shotgun')
  })

  it('persists the created organization', async () => {
    await createOrganizationUseCase.execute({ name: 'Shotgun' })

    const persistedOrganization = await organizationRepository.findById(FIXED_ORGANIZATION_ID)
    expect(persistedOrganization?.name).toBe('Shotgun')
  })
})
