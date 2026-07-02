import type { Event } from '../entities/Event'

export interface EventRepository {
  findById(id: string): Promise<Event | null>
  save(event: Event): Promise<void>
}
