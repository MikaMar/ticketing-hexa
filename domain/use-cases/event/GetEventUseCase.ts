import type { EventRepository } from '../../ports/EventRepository'
import type { Event } from '../../entities/Event'
import { EventNotFoundError } from '../../errors/EventNotFoundError'

export interface GetEventCommand {
  eventId: string
}

export class GetEventUseCase {
  constructor(private readonly eventRepo: EventRepository) {}

  async execute(command: GetEventCommand): Promise<Event> {
    const event = await this.eventRepo.findById(command.eventId)
    if (!event) throw new EventNotFoundError(command.eventId)
    return event
  }
}
