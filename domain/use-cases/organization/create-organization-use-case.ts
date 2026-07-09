import { ok, err, type Result } from 'neverthrow';
import type { OrganizationRepository } from '../../ports/repositories/organization-repository';
import type { IdGenerator } from '../../ports/id-generator';
import type { UseCase } from '../use-case';
import type { RepositoryError } from '../../errors/repository-error';
import { Organization } from '../../entities/organization';

export interface CreateOrganizationCommand {
  name: string;
}

export type CreateOrganizationError = RepositoryError;

export class CreateOrganizationUseCase implements UseCase<
  CreateOrganizationCommand,
  ReturnType<Organization['toJson']>,
  CreateOrganizationError
> {
  constructor(
    private readonly organizationRepo: OrganizationRepository,
    private readonly idGenerator: IdGenerator,
  ) {}

  async execute(
    command: CreateOrganizationCommand,
  ): Promise<Result<ReturnType<Organization['toJson']>, CreateOrganizationError>> {
    const organization = new Organization(this.idGenerator.generate(), command.name);

    const saveResult = await this.organizationRepo.save(organization);
    if (saveResult.isErr()) {
      return err(saveResult.error);
    }

    return ok(organization.toJson());
  }
}
