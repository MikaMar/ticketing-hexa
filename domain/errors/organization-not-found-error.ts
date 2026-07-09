import { DomainError } from './domain-error';

export class OrganizationNotFoundError extends DomainError {
  constructor(organizationId: string) {
    super(`Organization not found: ${organizationId}`);
  }
}
