import type { OutboxRepository } from '../../../domain/ports/OutboxRepository'
import type { OutboxMessage } from '../../../domain/entities/OutboxMessage'

export class InMemoryOutboxRepository implements OutboxRepository {
  private store = new Map<string, OutboxMessage>()

  async save(message: OutboxMessage): Promise<void> { this.store.set(message.id, message) }

  async findUnprocessed(): Promise<OutboxMessage[]> {
    return [...this.store.values()].filter(m => m.processedAt === null)
  }

  async markProcessed(id: string): Promise<void> {
    const message = this.store.get(id)
    if (message) this.store.set(id, { ...message, processedAt: new Date() })
  }
}
