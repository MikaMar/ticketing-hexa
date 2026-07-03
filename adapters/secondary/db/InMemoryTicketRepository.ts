import { okAsync, type ResultAsync } from 'neverthrow'
import type { TicketRepository } from '../../../domain/ports/repositories/TicketRepository'
import type { Ticket } from '../../../domain/entities/Ticket'
import type { RepositoryError } from '../../../domain/errors/RepositoryError'

export class InMemoryTicketRepository implements TicketRepository {
  private store = new Map<string, Ticket>()

  findById(id: string): ResultAsync<Ticket | null, RepositoryError> {
    return okAsync(this.store.get(id) ?? null)
  }

  findByEventIdAndUserId(eventId: string, userId: string): ResultAsync<Ticket | null, RepositoryError> {
    return okAsync([...this.store.values()].find(t => t.eventId === eventId && t.userId === userId) ?? null)
  }

  save(ticket: Ticket): ResultAsync<void, RepositoryError> {
    this.store.set(ticket.id, ticket)
    return okAsync(undefined)
  }
}
