import type { EventRepository } from '../../ports/EventRepository'
import type { OrganizationRepository } from '../../ports/OrganizationRepository'
import type { IdGenerator } from '../../ports/IdGenerator'
import type { UseCase } from '../UseCase'
import { Event } from '../../entities/Event'
import { OrganizationNotFoundError } from '../../errors/OrganizationNotFoundError'

export interface CreateEventCommand {
  organizationId: string
  name: string
  capacity: number
  date: Date
  priceInCents: number
  refundEnabled?: boolean
  refundPercentage?: number
}

export class CreateEventUseCase implements UseCase<CreateEventCommand, Event> {
  constructor(
    private readonly eventRepo: EventRepository,
    private readonly organizationRepo: OrganizationRepository,
    private readonly idGenerator: IdGenerator,
  ) {}

  async execute(command: CreateEventCommand): Promise<Event> {
    const organization = await this.organizationRepo.findById(command.organizationId)
    if (!organization) throw new OrganizationNotFoundError(command.organizationId)

    const event = new Event(
      this.idGenerator.generate(),
      command.name,
      command.organizationId,
      command.capacity,
      command.capacity,
      command.date,
      command.priceInCents,
      command.refundEnabled ?? false,
      command.refundPercentage ?? 0,
    )

    await this.eventRepo.save(event)
    return event
  }
}
