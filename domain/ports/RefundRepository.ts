import type { Refund } from '../entities/Refund'

export interface RefundRepository {
  save(refund: Refund): Promise<void>
  findByTicketId(ticketId: string): Promise<Refund | null>
}
