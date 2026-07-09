import type { IdGenerator } from '../domain/ports/id-generator';
import type { OrganizationRepository } from '../domain/ports/repositories/organization-repository';
import { CreateOrganizationUseCase } from '../domain/use-cases/organization/create-organization-use-case';
import { GetOrganizationUseCase } from '../domain/use-cases/organization/get-organization-use-case';

export interface OrganizationModuleDeps {
  idGenerator: IdGenerator;
  organizationRepository: OrganizationRepository;
}

export function buildOrganizationModule(deps: OrganizationModuleDeps) {
  const createOrganization = new CreateOrganizationUseCase(
    deps.organizationRepository,
    deps.idGenerator,
  );
  const getOrganization = new GetOrganizationUseCase(deps.organizationRepository);

  return { createOrganization, getOrganization };
}
