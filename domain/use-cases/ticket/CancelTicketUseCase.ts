import type { TicketRepository } from '../../ports/TicketRepository'
import type { OutboxRepository } from '../../ports/OutboxRepository'
import type { IdGenerator } from '../../ports/IdGenerator'
import type { Clock } from '../../ports/Clock'
import type { OutboxDispatcher } from './OutboxDispatcher'
import type { UseCase } from '../UseCase'
import { Ticket } from '../../entities/Ticket'
import { TicketNotFoundError } from '../../errors/TicketNotFoundError'

export interface CancelTicketCommand {
  ticketId: string
}

export class CancelTicketUseCase implements UseCase<CancelTicketCommand, Ticket> {
  constructor(
    private readonly ticketRepo: TicketRepository,
    private readonly outboxRepo: OutboxRepository,
    private readonly idGenerator: IdGenerator,
    private readonly clock: Clock,
    private readonly outboxDispatcher: OutboxDispatcher,
  ) {}

  async execute(command: CancelTicketCommand): Promise<Ticket> {
    const ticket = await this.ticketRepo.findById(command.ticketId)
    if (!ticket) throw new TicketNotFoundError(command.ticketId)

    const now = this.clock.now()
    ticket.cancel(now)
    await this.ticketRepo.save(ticket)

    await this.outboxRepo.save({
      id: this.idGenerator.generate(),
      eventType: 'TicketCancelled',
      payload: { ticketId: ticket.id, occurredAt: now },
      createdAt: now,
      processedAt: null,
    })

    try {
      await this.outboxDispatcher.processPending()
    } catch {
      // best-effort inline dispatch; a failed refund is retried by re-running processPending later
    }

    return ticket
  }
}
