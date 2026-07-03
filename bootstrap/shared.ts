import { InMemoryEventRepository } from '../adapters/secondary/db/InMemoryEventRepository'
import { InMemoryOrganizationRepository } from '../adapters/secondary/db/InMemoryOrganizationRepository'

export const idGenerator = { generate: () => crypto.randomUUID() }
export const clock = { now: () => new Date() }

// Shared across modules: the ticket module reads events created by the event
// module, and the event module validates organizations created by the
// organization module - so these two repositories are constructed once here
// rather than once per module.
export const eventRepository = new InMemoryEventRepository()
export const organizationRepository = new InMemoryOrganizationRepository()
