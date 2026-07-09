import type { IdGenerator } from '../domain/ports/id-generator';
import type { EventRepository } from '../domain/ports/repositories/event-repository';
import type { OrganizationRepository } from '../domain/ports/repositories/organization-repository';
import { CreateEventUseCase } from '../domain/use-cases/event/create-event-use-case';
import { GetEventUseCase } from '../domain/use-cases/event/get-event-use-case';

export interface EventModuleDeps {
  idGenerator: IdGenerator;
  eventRepository: EventRepository;
  organizationRepository: OrganizationRepository;
}

export function buildEventModule(deps: EventModuleDeps) {
  const createEvent = new CreateEventUseCase(
    deps.eventRepository,
    deps.organizationRepository,
    deps.idGenerator,
  );
  const getEvent = new GetEventUseCase(deps.eventRepository);

  return { createEvent, getEvent };
}
