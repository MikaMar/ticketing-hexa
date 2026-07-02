import type { OrganizationRepository } from '../../ports/OrganizationRepository'
import type { Organization } from '../../entities/Organization'
import type { UseCase } from '../UseCase'
import { OrganizationNotFoundError } from '../../errors/OrganizationNotFoundError'

export interface GetOrganizationCommand {
  organizationId: string
}

export class GetOrganizationUseCase implements UseCase<GetOrganizationCommand, Organization> {
  constructor(private readonly organizationRepo: OrganizationRepository) {}

  async execute(command: GetOrganizationCommand): Promise<Organization> {
    const organization = await this.organizationRepo.findById(command.organizationId)
    if (!organization) throw new OrganizationNotFoundError(command.organizationId)
    return organization
  }
}
