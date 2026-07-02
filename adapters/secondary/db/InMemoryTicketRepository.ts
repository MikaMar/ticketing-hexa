import type { TicketRepository } from '../../../domain/ports/TicketRepository'
import type { Ticket } from '../../../domain/entities/Ticket'

export class InMemoryTicketRepository implements TicketRepository {
  private store: Ticket[] = []

  async findByEventIdAndUserId(eventId: string, userId: string): Promise<Ticket | null> {
    return this.store.find(t => t.eventId === eventId && t.userId === userId) ?? null
  }

  async save(ticket: Ticket): Promise<void> { this.store.push(ticket) }
}
