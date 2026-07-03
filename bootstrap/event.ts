import type { IdGenerator } from '../domain/ports/IdGenerator'
import type { EventRepository } from '../domain/ports/repositories/EventRepository'
import type { OrganizationRepository } from '../domain/ports/repositories/OrganizationRepository'
import { CreateEventUseCase } from '../domain/use-cases/event/CreateEventUseCase'
import { GetEventUseCase } from '../domain/use-cases/event/GetEventUseCase'

export interface EventModuleDeps {
  idGenerator: IdGenerator
  eventRepository: EventRepository
  organizationRepository: OrganizationRepository
}

export function buildEventModule(deps: EventModuleDeps) {
  const createEvent = new CreateEventUseCase(deps.eventRepository, deps.organizationRepository, deps.idGenerator)
  const getEvent = new GetEventUseCase(deps.eventRepository)

  return { createEvent, getEvent }
}
