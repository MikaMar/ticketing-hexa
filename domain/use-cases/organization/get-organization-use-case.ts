import { ok, err, type Result } from 'neverthrow';
import type { OrganizationRepository } from '../../ports/repositories/organization-repository';
import type { Organization } from '../../entities/organization';
import type { UseCase } from '../use-case';
import type { RepositoryError } from '../../errors/repository-error';
import { OrganizationNotFoundError } from '../../errors/organization-not-found-error';

export interface GetOrganizationCommand {
  organizationId: string;
}

export type GetOrganizationError = OrganizationNotFoundError | RepositoryError;

export class GetOrganizationUseCase implements UseCase<
  GetOrganizationCommand,
  ReturnType<Organization['toJson']>,
  GetOrganizationError
> {
  constructor(private readonly organizationRepo: OrganizationRepository) {}

  async execute(
    command: GetOrganizationCommand,
  ): Promise<Result<ReturnType<Organization['toJson']>, GetOrganizationError>> {
    const result = await this.organizationRepo.findById(command.organizationId);
    if (result.isErr()) {
      return err(result.error);
    }
    if (!result.value) {
      return err(new OrganizationNotFoundError(command.organizationId));
    }
    return ok(result.value.toJson());
  }
}
