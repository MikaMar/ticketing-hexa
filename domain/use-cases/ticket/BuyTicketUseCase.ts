import { ok, err, type Result } from 'neverthrow'
import type { EventRepository } from '../../ports/repositories/EventRepository'
import type { UserRepository } from '../../ports/repositories/UserRepository'
import type { TicketRepository } from '../../ports/repositories/TicketRepository'
import type { IdGenerator } from '../../ports/IdGenerator'
import type { Clock } from '../../ports/Clock'
import type { UseCase } from '../UseCase'
import type { RepositoryError } from '../../errors/RepositoryError'
import { Ticket, type RebateBeneficiary } from '../../entities/Ticket'
import { EventNotFoundError } from '../../errors/EventNotFoundError'
import { UserNotFoundError } from '../../errors/UserNotFoundError'
import { TicketAlreadyPurchasedError } from '../../errors/TicketAlreadyPurchasedError'
import { EventFullError } from '../../errors/EventFullError'

export interface BuyTicketCommand {
  userId: string
  eventId: string
  feesInCents?: number
  rebateAmountInCents?: number
  rebateBeneficiary?: RebateBeneficiary
}

export type BuyTicketError =
  | EventNotFoundError
  | UserNotFoundError
  | TicketAlreadyPurchasedError
  | EventFullError
  | RepositoryError

export class BuyTicketUseCase implements UseCase<BuyTicketCommand, Ticket, BuyTicketError> {
  constructor(
    private readonly eventRepo: EventRepository,
    private readonly userRepo: UserRepository,
    private readonly ticketRepo: TicketRepository,
    private readonly idGenerator: IdGenerator,
    private readonly clock: Clock,
  ) {}

  async execute(command: BuyTicketCommand): Promise<Result<Ticket, BuyTicketError>> {
    const [eventResult, userResult] = await Promise.all([
      this.eventRepo.findById(command.eventId),
      this.userRepo.findById(command.userId),
    ])

    if (eventResult.isErr()) return err(eventResult.error)
    if (userResult.isErr()) return err(userResult.error)

    const event = eventResult.value
    const user = userResult.value

    if (!event) return err(new EventNotFoundError(command.eventId))
    if (!user) return err(new UserNotFoundError(command.userId))

    const existingResult = await this.ticketRepo.findByEventIdAndUserId(command.eventId, command.userId)
    if (existingResult.isErr()) return err(existingResult.error)
    if (existingResult.value) return err(new TicketAlreadyPurchasedError(command.eventId, command.userId))

    if (!event.hasAvailableSeats()) return err(new EventFullError(event.id))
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

    const [saveTicketResult, saveEventResult] = await Promise.all([
      this.ticketRepo.save(ticket),
      this.eventRepo.save(event),
    ])

    if (saveTicketResult.isErr()) return err(saveTicketResult.error)
    if (saveEventResult.isErr()) return err(saveEventResult.error)

    return ok(ticket)
  }
}
