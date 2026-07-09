import { ok, err, type Result } from 'neverthrow';
import type { EventRepository } from '../../ports/repositories/event-repository';
import type { OrganizationRepository } from '../../ports/repositories/organization-repository';
import type { IdGenerator } from '../../ports/id-generator';
import type { UseCase } from '../use-case';
import type { RepositoryError } from '../../errors/repository-error';
import { Event } from '../../entities/event';
import { Money } from '../../value-objects/money';
import { OrganizationNotFoundError } from '../../errors/organization-not-found-error';

export interface CreateEventCommand {
  organizationId: string;
  name: string;
  capacity: number;
  date: Date;
  priceInCents: number;
  refundEnabled?: boolean;
  refundPercentage?: number;
}

export type CreateEventError = OrganizationNotFoundError | RepositoryError;

export class CreateEventUseCase implements UseCase<
  CreateEventCommand,
  ReturnType<Event['toJson']>,
  CreateEventError
> {
  constructor(
    private readonly eventRepo: EventRepository,
    private readonly organizationRepo: OrganizationRepository,
    private readonly idGenerator: IdGenerator,
  ) {}

  async execute(
    command: CreateEventCommand,
  ): Promise<Result<ReturnType<Event['toJson']>, CreateEventError>> {
    const organizationResult = await this.organizationRepo.findById(command.organizationId);
    if (organizationResult.isErr()) {
      return err(organizationResult.error);
    }
    if (!organizationResult.value) {
      return err(new OrganizationNotFoundError(command.organizationId));
    }

    const event = new Event(
      this.idGenerator.generate(),
      command.name,
      command.organizationId,
      command.capacity,
      command.capacity,
      command.date,
      Money.create(command.priceInCents),
      command.refundEnabled ?? false,
      command.refundPercentage ?? 0,
    );

    const saveResult = await this.eventRepo.save(event);
    if (saveResult.isErr()) {
      return err(saveResult.error);
    }

    return ok(event.toJson());
  }
}
