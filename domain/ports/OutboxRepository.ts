import type { OutboxMessage } from '../entities/OutboxMessage'

export interface OutboxRepository {
  save(message: OutboxMessage): Promise<void>
  findUnprocessed(): Promise<OutboxMessage[]>
  markProcessed(id: string): Promise<void>
}
