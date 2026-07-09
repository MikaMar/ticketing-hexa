import { ok, err, type Result } from 'neverthrow'
import type { EventRepository } from '../../ports/repositories/EventRepository'
import type { Event } from '../../entities/Event'
import type { UseCase } from '../UseCase'
import type { RepositoryError } from '../../errors/RepositoryError'
import { EventNotFoundError } from '../../errors/EventNotFoundError'

export interface GetEventCommand {
  eventId: string
}

export type GetEventError = EventNotFoundError | RepositoryError

export class GetEventUseCase implements UseCase<GetEventCommand, ReturnType<Event['toJson']>, GetEventError> {
  constructor(private readonly eventRepo: EventRepository) {}

  async execute(command: GetEventCommand): Promise<Result<ReturnType<Event['toJson']>, GetEventError>> {
    const result = await this.eventRepo.findById(command.eventId)
    if (result.isErr()) return err(result.error)
    if (!result.value) return err(new EventNotFoundError(command.eventId))
    return ok(result.value.toJson())
  }
}
