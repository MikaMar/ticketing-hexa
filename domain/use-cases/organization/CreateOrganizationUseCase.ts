import type { OrganizationRepository } from '../../ports/OrganizationRepository'
import type { IdGenerator } from '../../ports/IdGenerator'
import type { UseCase } from '../UseCase'
import { Organization } from '../../entities/Organization'

export interface CreateOrganizationCommand {
  name: string
}

export class CreateOrganizationUseCase implements UseCase<CreateOrganizationCommand, Organization> {
  constructor(
    private readonly organizationRepo: OrganizationRepository,
    private readonly idGenerator: IdGenerator,
  ) {}

  async execute(command: CreateOrganizationCommand): Promise<Organization> {
    const organization = new Organization(this.idGenerator.generate(), command.name)
    await this.organizationRepo.save(organization)
    return organization
  }
}
