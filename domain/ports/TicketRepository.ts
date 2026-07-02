import type { Ticket } from '../entities/Ticket'

export interface TicketRepository {
  findByEventIdAndUserId(eventId: string, userId: string): Promise<Ticket | null>
  save(ticket: Ticket): Promise<void>
}
