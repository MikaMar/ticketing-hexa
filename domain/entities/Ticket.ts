export type TicketStatus = 'active' | 'cancelled'

export class Ticket {
  constructor(
    public readonly id: string,
    public readonly eventId: string,
    public readonly userId: string,
    public readonly status: TicketStatus,
    public readonly purchasedAt: Date,
  ) {}
}
