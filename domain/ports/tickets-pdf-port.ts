export interface TicketsPdfPort {
  deleteForOrder(orderId: number): Promise<void>;
}
