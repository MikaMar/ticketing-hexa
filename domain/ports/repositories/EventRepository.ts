import type { ResultAsync } from 'neverthrow'
import type { Event } from '../../entities/Event'
import type { RepositoryError } from '../../errors/RepositoryError'

export interface EventRepository {
  findById(id: string): ResultAsync<Event | null, RepositoryError>
  save(event: Event): ResultAsync<void, RepositoryError>
}
