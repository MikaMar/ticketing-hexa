import type { ResultAsync } from 'neverthrow';
import type { Event } from '../../entities/event';
import type { RepositoryError } from '../../errors/repository-error';

export interface EventRepository {
  findById(id: string): ResultAsync<Event | null, RepositoryError>;
  save(event: Event): ResultAsync<void, RepositoryError>;
}
