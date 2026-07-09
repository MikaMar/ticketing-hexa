import { ok, err, type Result } from 'neverthrow';
import type { UnitOfWork } from '../../ports/unit-of-work';
import type { EventRepository } from '../../ports/repositories/event-repository';
import type { UserRepository } from '../../ports/repositories/user-repository';
import type { TicketRepository } from '../../ports/repositories/ticket-repository';
import type { IdGenerator } from '../../ports/id-generator';
import type { Clock } from '../../ports/clock';
import type { Logger } from '../../ports/logger';
import type { UseCase } from '../use-case';
import { RepositoryError } from '../../errors/repository-error';
import { Ticket, type RebateBeneficiary } from '../../entities/ticket';
import { EventNotFoundError } from '../../errors/event-not-found-error';
import { UserNotFoundError } from '../../errors/user-not-found-error';
import { TicketAlreadyPurchasedError } from '../../errors/ticket-already-purchased-error';
import { EventFullError } from '../../errors/event-full-error';

export interface BuyTicketCommand {
  userId: string;
  eventId: string;
  feesInCents?: number;
  rebateAmountInCents?: number;
  rebateBeneficiary?: RebateBeneficiary;
}

export type BuyTicketError =
  | EventNotFoundError
  | UserNotFoundError
  | TicketAlreadyPurchasedError
  | EventFullError
  | RepositoryError;

export interface BuyTicketTransactionContext {
  eventRepository: EventRepository;
  userRepository: UserRepository;
  ticketRepository: TicketRepository;
}

export class BuyTicketUseCase implements UseCase<BuyTicketCommand, Ticket, BuyTicketError> {
  constructor(
    private readonly unitOfWork: UnitOfWork<BuyTicketTransactionContext>,
    private readonly idGenerator: IdGenerator,
    private readonly clock: Clock,
    private readonly logger: Logger,
  ) {}

  async execute(command: BuyTicketCommand): Promise<Result<Ticket, BuyTicketError>> {
    // The whole read-check-write sequence runs in a single transaction:
    // isolation prevents two concurrent purchases from both seeing the last
    // seat, and any error (returned or thrown) rolls back partial writes.
    const result = await this.unitOfWork.run((tx) => this.buyTicket(tx, command));

    if (result.isOk()) {
      this.logger.info('ticket.purchased', {
        ticketId: result.value.id,
        eventId: command.eventId,
        userId: command.userId,
      });
    } else if (result.error instanceof RepositoryError) {
      this.logger.error('ticket.purchase_failed', {
        eventId: command.eventId,
        userId: command.userId,
        reason: result.error.message,
      });
    } else {
      this.logger.warn('ticket.purchase_rejected', {
        eventId: command.eventId,
        userId: command.userId,
        reason: result.error.name,
      });
    }

    return result;
  }

  private async buyTicket(
    tx: BuyTicketTransactionContext,
    command: BuyTicketCommand,
  ): Promise<Result<Ticket, BuyTicketError>> {
    const eventResult = await tx.eventRepository.findById(command.eventId);
    if (eventResult.isErr()) {
      return err(eventResult.error);
    }
    const event = eventResult.value;
    if (!event) {
      return err(new EventNotFoundError(command.eventId));
    }

    const userResult = await tx.userRepository.findById(command.userId);
    if (userResult.isErr()) {
      return err(userResult.error);
    }
    const user = userResult.value;
    if (!user) {
      return err(new UserNotFoundError(command.userId));
    }

    const existingResult = await tx.ticketRepository.findByEventIdAndUserId(
      command.eventId,
      command.userId,
    );
    if (existingResult.isErr()) {
      return err(existingResult.error);
    }
    if (existingResult.value) {
      return err(new TicketAlreadyPurchasedError(command.eventId, command.userId));
    }

    if (!event.hasAvailableSeats()) {
      return err(new EventFullError(event.id));
    }
    event.reserveSeat();

    const ticket = new Ticket(
      this.idGenerator.generate(),
      event.id,
      user.id,
      'active',
      this.clock.now(),
      event.price.amountInCents,
      command.feesInCents ?? 0,
      command.rebateAmountInCents ?? 0,
      command.rebateBeneficiary ?? null,
    );

    const saveTicketResult = await tx.ticketRepository.save(ticket);
    if (saveTicketResult.isErr()) {
      return err(saveTicketResult.error);
    }

    const saveEventResult = await tx.eventRepository.save(event);
    if (saveEventResult.isErr()) {
      return err(saveEventResult.error);
    }

    return ok(ticket);
  }
}
