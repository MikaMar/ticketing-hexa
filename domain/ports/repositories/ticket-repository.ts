import type { ResultAsync } from 'neverthrow';
import type { Ticket } from '../../entities/ticket';
import type { RepositoryError } from '../../errors/repository-error';

export interface TicketRepository {
  findById(id: string): ResultAsync<Ticket | null, RepositoryError>;
  findByEventIdAndUserId(
    eventId: string,
    userId: string,
  ): ResultAsync<Ticket | null, RepositoryError>;
  save(ticket: Ticket): ResultAsync<void, RepositoryError>;
}
