import type { Organization } from '../entities/Organization'

export interface OrganizationRepository {
  findById(id: string): Promise<Organization | null>
  save(organization: Organization): Promise<void>
}
