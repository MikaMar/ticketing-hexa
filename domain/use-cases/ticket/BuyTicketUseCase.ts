import type { EventRepository } from '../../ports/EventRepository'
import type { UserRepository } from '../../ports/UserRepository'
import type { TicketRepository } from '../../ports/TicketRepository'
import type { IdGenerator } from '../../ports/IdGenerator'
import type { Clock } from '../../ports/Clock'
import type { UseCase } from '../UseCase'
import { Ticket, type RebateBeneficiary } from '../../entities/Ticket'
import { EventNotFoundError } from '../../errors/EventNotFoundError'
import { UserNotFoundError } from '../../errors/UserNotFoundError'
import { TicketAlreadyPurchasedError } from '../../errors/TicketAlreadyPurchasedError'

export interface BuyTicketCommand {
  userId: string
  eventId: string
  feesInCents?: number
  rebateAmountInCents?: number
  rebateBeneficiary?: RebateBeneficiary
}

export class BuyTicketUseCase implements UseCase<BuyTicketCommand, Ticket> {
  constructor(
    private readonly eventRepo: EventRepository,
    private readonly userRepo: UserRepository,
    private readonly ticketRepo: TicketRepository,
    private readonly idGenerator: IdGenerator,
    private readonly clock: Clock,
  ) {}

  async execute(command: BuyTicketCommand): Promise<Ticket> {
    const [event, user] = await Promise.all([
      this.eventRepo.findById(command.eventId),
      this.userRepo.findById(command.userId),
    ])

    if (!event) throw new EventNotFoundError(command.eventId)
    if (!user) throw new UserNotFoundError(command.userId)

    const existing = await this.ticketRepo.findByEventIdAndUserId(command.eventId, command.userId)
    if (existing) throw new TicketAlreadyPurchasedError(command.eventId, command.userId)

    event.reserveSeat()

    const ticket = new Ticket(
      this.idGenerator.generate(),
      event.id,
      user.id,
      'active',
      this.clock.now(),
      event.priceInCents,
      command.feesInCents ?? 0,
      command.rebateAmountInCents ?? 0,
      command.rebateBeneficiary ?? null,
    )

    await Promise.all([
      this.ticketRepo.save(ticket),
      this.eventRepo.save(event),
    ])

    return ticket
  }
}
