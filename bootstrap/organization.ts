import type { IdGenerator } from '../domain/ports/IdGenerator'
import type { OrganizationRepository } from '../domain/ports/repositories/OrganizationRepository'
import { CreateOrganizationUseCase } from '../domain/use-cases/organization/CreateOrganizationUseCase'
import { GetOrganizationUseCase } from '../domain/use-cases/organization/GetOrganizationUseCase'

export interface OrganizationModuleDeps {
  idGenerator: IdGenerator
  organizationRepository: OrganizationRepository
}

export function buildOrganizationModule(deps: OrganizationModuleDeps) {
  const createOrganization = new CreateOrganizationUseCase(deps.organizationRepository, deps.idGenerator)
  const getOrganization = new GetOrganizationUseCase(deps.organizationRepository)

  return { createOrganization, getOrganization }
}
