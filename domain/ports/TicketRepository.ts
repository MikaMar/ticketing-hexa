import type { Ticket } from '../entities/Ticket'

export interface TicketRepository {
  findById(id: string): Promise<Ticket | null>
  findByEventIdAndUserId(eventId: string, userId: string): Promise<Ticket | null>
  save(ticket: Ticket): Promise<void>
}
