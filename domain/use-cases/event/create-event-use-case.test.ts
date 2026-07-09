import { describe, it, expect, beforeEach } from 'vitest';
import { okAsync, type ResultAsync } from 'neverthrow';
import { CreateEventUseCase } from './create-event-use-case';
import { Event } from '../../entities/event';
import { Organization } from '../../entities/organization';
import type { EventRepository } from '../../ports/repositories/event-repository';
import type { OrganizationRepository } from '../../ports/repositories/organization-repository';
import type { RepositoryError } from '../../errors/repository-error';
import { OrganizationNotFoundError } from '../../errors/organization-not-found-error';

class InMemoryEventRepository implements EventRepository {
  private store = new Map<string, Event>();
  findById(id: string): ResultAsync<Event | null, RepositoryError> {
    return okAsync(this.store.get(id) ?? null);
  }
  save(event: Event): ResultAsync<void, RepositoryError> {
    this.store.set(event.id, event);
    return okAsync(undefined);
  }
}

class InMemoryOrganizationRepository implements OrganizationRepository {
  private store = new Map<string, Organization>();
  seed(organization: Organization) {
    this.store.set(organization.id, organization);
  }
  findById(id: string): ResultAsync<Organization | null, RepositoryError> {
    return okAsync(this.store.get(id) ?? null);
  }
  save(organization: Organization): ResultAsync<void, RepositoryError> {
    this.store.set(organization.id, organization);
    return okAsync(undefined);
  }
}

const FIXED_EVENT_ID = 'event-id-1';
const fixedIdGenerator = { generate: () => FIXED_EVENT_ID };
const EVENT_DATE = new Date('2026-12-31');

describe('CreateEventUseCase', () => {
  let eventRepository: InMemoryEventRepository;
  let organizationRepository: InMemoryOrganizationRepository;
  let createEventUseCase: CreateEventUseCase;

  beforeEach(() => {
    eventRepository = new InMemoryEventRepository();
    organizationRepository = new InMemoryOrganizationRepository();
    createEventUseCase = new CreateEventUseCase(
      eventRepository,
      organizationRepository,
      fixedIdGenerator,
    );
  });

  it('creates an event with all seats available and the given price', async () => {
    organizationRepository.seed(new Organization('org-1', 'Shotgun'));

    const result = await createEventUseCase.execute({
      organizationId: 'org-1',
      name: 'Techno Night',
      capacity: 200,
      date: EVENT_DATE,
      priceInCents: 1000,
    });

    const event = result._unsafeUnwrap();
    expect(event.id).toBe(FIXED_EVENT_ID);
    expect(event.organizationId).toBe('org-1');
    expect(event.name).toBe('Techno Night');
    expect(event.capacity).toBe(200);
    expect(event.availableSeats).toBe(200);
    expect(event.priceInCents).toBe(1000);
    expect(event.refundEnabled).toBe(false);
    expect(event.refundPercentage).toBe(0);
  });

  it('creates an event with the given refund policy when provided', async () => {
    organizationRepository.seed(new Organization('org-1', 'Shotgun'));

    const result = await createEventUseCase.execute({
      organizationId: 'org-1',
      name: 'Jazz Night',
      capacity: 100,
      date: EVENT_DATE,
      priceInCents: 1000,
      refundEnabled: true,
      refundPercentage: 80,
    });

    const event = result._unsafeUnwrap();
    expect(event.refundEnabled).toBe(true);
    expect(event.refundPercentage).toBe(80);
  });

  it('persists the created event', async () => {
    organizationRepository.seed(new Organization('org-1', 'Shotgun'));

    await createEventUseCase.execute({
      organizationId: 'org-1',
      name: 'Techno Night',
      capacity: 200,
      date: EVENT_DATE,
      priceInCents: 1000,
    });

    const persistedEventResult = await eventRepository.findById(FIXED_EVENT_ID);
    expect(persistedEventResult._unsafeUnwrap()?.name).toBe('Techno Night');
  });

  it('returns an error result with OrganizationNotFoundError when the organization does not exist', async () => {
    const result = await createEventUseCase.execute({
      organizationId: 'unknown-org',
      name: 'Techno Night',
      capacity: 200,
      date: EVENT_DATE,
      priceInCents: 1000,
    });

    expect(result._unsafeUnwrapErr()).toBeInstanceOf(OrganizationNotFoundError);
  });
});
