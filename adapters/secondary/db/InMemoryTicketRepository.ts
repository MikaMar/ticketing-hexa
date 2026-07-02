import type { TicketRepository } from '../../../domain/ports/TicketRepository'
import type { Ticket } from '../../../domain/entities/Ticket'

export class InMemoryTicketRepository implements TicketRepository {
  private store = new Map<string, Ticket>()

  async findById(id: string): Promise<Ticket | null> { return this.store.get(id) ?? null }

  async findByEventIdAndUserId(eventId: string, userId: string): Promise<Ticket | null> {
    return [...this.store.values()].find(t => t.eventId === eventId && t.userId === userId) ?? null
  }

  async save(ticket: Ticket): Promise<void> { this.store.set(ticket.id, ticket) }
}
