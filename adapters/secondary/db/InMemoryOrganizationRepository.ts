import type { OrganizationRepository } from '../../../domain/ports/OrganizationRepository'
import type { Organization } from '../../../domain/entities/Organization'

export class InMemoryOrganizationRepository implements OrganizationRepository {
  private store = new Map<string, Organization>()

  seed(organization: Organization): void { this.store.set(organization.id, organization) }
  async findById(id: string): Promise<Organization | null> { return this.store.get(id) ?? null }
  async save(organization: Organization): Promise<void> { this.store.set(organization.id, organization) }
}
