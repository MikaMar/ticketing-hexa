import type { ResultAsync } from 'neverthrow';
import type { Refund } from '../../entities/refund';
import type { RepositoryError } from '../../errors/repository-error';

export interface RefundRepository {
  save(refund: Refund): ResultAsync<void, RepositoryError>;
  findByTicketId(ticketId: string): ResultAsync<Refund | null, RepositoryError>;
}
