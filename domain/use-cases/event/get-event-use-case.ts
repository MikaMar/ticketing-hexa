import { ok, err, type Result } from 'neverthrow';
import type { EventRepository } from '../../ports/repositories/event-repository';
import type { Event } from '../../entities/event';
import type { UseCase } from '../use-case';
import type { RepositoryError } from '../../errors/repository-error';
import { EventNotFoundError } from '../../errors/event-not-found-error';

export interface GetEventCommand {
  eventId: string;
}

export type GetEventError = EventNotFoundError | RepositoryError;

export class GetEventUseCase implements UseCase<
  GetEventCommand,
  ReturnType<Event['toJson']>,
  GetEventError
> {
  constructor(private readonly eventRepo: EventRepository) {}

  async execute(
    command: GetEventCommand,
  ): Promise<Result<ReturnType<Event['toJson']>, GetEventError>> {
    const result = await this.eventRepo.findById(command.eventId);
    if (result.isErr()) {
      return err(result.error);
    }
    if (!result.value) {
      return err(new EventNotFoundError(command.eventId));
    }
    return ok(result.value.toJson());
  }
}
