import { ok, err, type Result, type ResultAsync } from 'neverthrow'
import type { UseCase } from '../UseCase'
import type { IdGenerator } from '../../ports/IdGenerator'
import type { Clock } from '../../ports/Clock'
import type { RepositoryError } from '../../errors/RepositoryError'
import { TicketNotFoundError } from '../../errors/TicketNotFoundError'
import { TicketAlreadyCancelledError } from '../../errors/TicketAlreadyCancelledError'
import { cancelTicket, type Ticket_FDDD } from '../../entities/Ticket_FDDD'
import type { OutboxMessage } from '../../events/OutboxMessage'
import type { makeOutboxDispatcher } from './OutboxDispatcher_FDDD'

export interface CancelTicketCommand_FDDD {
  ticketId: string
}

export type CancelTicketError_FDDD = TicketNotFoundError | TicketAlreadyCancelledError | RepositoryError

export interface CancelTicketUseCaseDeps_FDDD {
  findTicketById: (id: string) => ResultAsync<Ticket_FDDD | null, RepositoryError>
  saveTicket: (ticket: Ticket_FDDD) => ResultAsync<void, RepositoryError>
  saveOutboxMessage: (message: OutboxMessage) => ResultAsync<void, RepositoryError>
  idGenerator: IdGenerator
  clock: Clock
  outboxDispatcher: ReturnType<typeof makeOutboxDispatcher>
}

// The factory function IS the "constructor injection": deps are closed
// over instead of assigned to `this`. The returned object structurally
// satisfies UseCase<...> - no `implements`, no class at all.
export function makeCancelTicketUseCase(
  deps: CancelTicketUseCaseDeps_FDDD,
): UseCase<CancelTicketCommand_FDDD, Ticket_FDDD, CancelTicketError_FDDD> {
  return {
    async execute(command: CancelTicketCommand_FDDD): Promise<Result<Ticket_FDDD, CancelTicketError_FDDD>> {
      const ticketResult = await deps.findTicketById(command.ticketId)
      if (ticketResult.isErr()) return err(ticketResult.error)

      const ticket = ticketResult.value
      if (!ticket) return err(new TicketNotFoundError(command.ticketId))

      const now = deps.clock.now()
      const cancelledResult = cancelTicket(ticket, now)
      if (cancelledResult.isErr()) return err(cancelledResult.error)

      const cancelledTicket = cancelledResult.value

      const saveTicketResult = await deps.saveTicket(cancelledTicket)
      if (saveTicketResult.isErr()) return err(saveTicketResult.error)

      const saveOutboxResult = await deps.saveOutboxMessage({
        id: deps.idGenerator.generate(),
        eventType: 'TicketCancelled',
        payload: { ticketId: cancelledTicket.id, occurredAt: now },
        createdAt: now,
        processedAt: null,
      })
      if (saveOutboxResult.isErr()) return err(saveOutboxResult.error)

      // best-effort inline dispatch; a failed refund just leaves its
      // outbox message unprocessed for retry
      await deps.outboxDispatcher.processPending()

      return ok(cancelledTicket)
    },
  }
}
