import { ok, err, type Result } from 'neverthrow'
import type { TicketRepository } from '../../ports/repositories/TicketRepository'
import type { OutboxRepository } from '../../ports/repositories/OutboxRepository'
import type { IdGenerator } from '../../ports/IdGenerator'
import type { Clock } from '../../ports/Clock'
import type { OutboxDispatcher } from './OutboxDispatcher'
import type { UseCase } from '../UseCase'
import type { RepositoryError } from '../../errors/RepositoryError'
import { Ticket } from '../../entities/Ticket'
import { TicketNotFoundError } from '../../errors/TicketNotFoundError'
import { TicketAlreadyCancelledError } from '../../errors/TicketAlreadyCancelledError'

export interface CancelTicketCommand {
  ticketId: string
}

export type CancelTicketError = TicketNotFoundError | TicketAlreadyCancelledError | RepositoryError

export class CancelTicketUseCase implements UseCase<CancelTicketCommand, Ticket, CancelTicketError> {
  constructor(
    private readonly ticketRepo: TicketRepository,
    private readonly outboxRepo: OutboxRepository,
    private readonly idGenerator: IdGenerator,
    private readonly clock: Clock,
    private readonly outboxDispatcher: OutboxDispatcher,
  ) {}

  async execute(command: CancelTicketCommand): Promise<Result<Ticket, CancelTicketError>> {
    const ticketResult = await this.ticketRepo.findById(command.ticketId)
    if (ticketResult.isErr()) return err(ticketResult.error)

    const ticket = ticketResult.value
    if (!ticket) return err(new TicketNotFoundError(command.ticketId))
    if (ticket.status === 'cancelled') return err(new TicketAlreadyCancelledError(ticket.id))

    const now = this.clock.now()
    ticket.cancel(now)

    const saveTicketResult = await this.ticketRepo.save(ticket)
    if (saveTicketResult.isErr()) return err(saveTicketResult.error)

    const saveOutboxResult = await this.outboxRepo.save({
      id: this.idGenerator.generate(),
      eventType: 'TicketCancelled',
      payload: { ticketId: ticket.id, occurredAt: now },
      createdAt: now,
      processedAt: null,
    })
    if (saveOutboxResult.isErr()) return err(saveOutboxResult.error)

    // best-effort inline dispatch; OutboxDispatcher never rejects, a failed
    // refund just leaves its message unprocessed for retry
    await this.outboxDispatcher.processPending()

    return ok(ticket)
  }
}
