import { ok, err, type Result } from 'neverthrow'
import type { UnitOfWork } from '../../ports/UnitOfWork'
import type { EventRepository } from '../../ports/repositories/EventRepository'
import type { UserRepository } from '../../ports/repositories/UserRepository'
import type { TicketRepository } from '../../ports/repositories/TicketRepository'
import type { IdGenerator } from '../../ports/IdGenerator'
import type { Clock } from '../../ports/Clock'
import type { Logger } from '../../ports/Logger'
import type { UseCase } from '../UseCase'
import { RepositoryError } from '../../errors/RepositoryError'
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

export interface BuyTicketTransactionContext {
  eventRepository: EventRepository
  userRepository: UserRepository
  ticketRepository: TicketRepository
}

export class BuyTicketUseCase implements UseCase<BuyTicketCommand, ReturnType<Ticket['toJSON']>, BuyTicketError> {
  constructor(
    private readonly unitOfWork: UnitOfWork<BuyTicketTransactionContext>,
    private readonly idGenerator: IdGenerator,
    private readonly clock: Clock,
    private readonly logger: Logger,
  ) {}

  async execute(command: BuyTicketCommand): Promise<Result<ReturnType<Ticket['toJSON']>, BuyTicketError>> {
    // The whole read-check-write sequence runs in a single transaction:
    // isolation prevents two concurrent purchases from both seeing the last
    // seat, and any error (returned or thrown) rolls back partial writes.
    const result = await this.unitOfWork.run(tx => this.buyTicket(tx, command))

    if (result.isOk()) {
      this.logger.info('ticket.purchased', { ticketId: result.value.id, eventId: command.eventId, userId: command.userId })
    } else if (result.error instanceof RepositoryError) {
      this.logger.error('ticket.purchase_failed', { eventId: command.eventId, userId: command.userId, reason: result.error.message })
    } else {
      this.logger.warn('ticket.purchase_rejected', { eventId: command.eventId, userId: command.userId, reason: result.error.name })
    }

    return result
  }

  private async buyTicket(
    tx: BuyTicketTransactionContext,
    command: BuyTicketCommand,
  ): Promise<Result<ReturnType<Ticket['toJSON']>, BuyTicketError>> {
    const eventResult = await tx.eventRepository.findById(command.eventId)
    if (eventResult.isErr()) return err(eventResult.error)
    const event = eventResult.value
    if (!event) return err(new EventNotFoundError(command.eventId))

    const userResult = await tx.userRepository.findById(command.userId)
    if (userResult.isErr()) return err(userResult.error)
    const user = userResult.value
    if (!user) return err(new UserNotFoundError(command.userId))

    const existingResult = await tx.ticketRepository.findByEventIdAndUserId(command.eventId, command.userId)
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

    const saveTicketResult = await tx.ticketRepository.save(ticket)
    if (saveTicketResult.isErr()) return err(saveTicketResult.error)

    const saveEventResult = await tx.eventRepository.save(event)
    if (saveEventResult.isErr()) return err(saveEventResult.error)

    return ok(ticket.toJSON())
  }
}
