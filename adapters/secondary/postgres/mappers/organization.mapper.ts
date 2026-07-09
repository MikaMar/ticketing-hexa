import { Organization } from '../../../../domain/entities/organization';
import { organizations } from '../schema';

type OrganizationRow = typeof organizations.$inferSelect;

export function toDomain(row: OrganizationRow): Organization {
  return new Organization(row.id, row.name);
}

export function toRow(organization: Organization) {
  return {
    id: organization.id,
    name: organization.name,
  };
}
