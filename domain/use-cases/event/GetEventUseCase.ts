import type { EventRepository } from '../../ports/EventRepository'
import type { Event } from '../../entities/Event'
import type { UseCase } from '../UseCase'
import { EventNotFoundError } from '../../errors/EventNotFoundError'

export interface GetEventCommand {
  eventId: string
}

export class GetEventUseCase implements UseCase<GetEventCommand, Event> {
  constructor(private readonly eventRepo: EventRepository) {}

  async execute(command: GetEventCommand): Promise<Event> {
    const event = await this.eventRepo.findById(command.eventId)
    if (!event) throw new EventNotFoundError(command.eventId)
    return event
  }
}
