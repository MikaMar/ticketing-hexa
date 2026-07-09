import { ok, err, type Result } from 'neverthrow'
import type { OrganizationRepository } from '../../ports/repositories/OrganizationRepository'
import type { IdGenerator } from '../../ports/IdGenerator'
import type { UseCase } from '../UseCase'
import type { RepositoryError } from '../../errors/RepositoryError'
import { Organization } from '../../entities/Organization'

export interface CreateOrganizationCommand {
  name: string
}

export type CreateOrganizationError = RepositoryError

export class CreateOrganizationUseCase implements UseCase<CreateOrganizationCommand, ReturnType<Organization['toJson']>, CreateOrganizationError> {
  constructor(
    private readonly organizationRepo: OrganizationRepository,
    private readonly idGenerator: IdGenerator,
  ) {}

  async execute(command: CreateOrganizationCommand): Promise<Result<ReturnType<Organization['toJson']>, CreateOrganizationError>> {
    const organization = new Organization(this.idGenerator.generate(), command.name)

    const saveResult = await this.organizationRepo.save(organization)
    if (saveResult.isErr()) return err(saveResult.error)

    return ok(organization.toJson())
  }
}
