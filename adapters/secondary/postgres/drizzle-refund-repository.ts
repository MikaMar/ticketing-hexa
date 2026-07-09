import { eq } from 'drizzle-orm';
import { ResultAsync } from 'neverthrow';
import type { RefundRepository } from '../../../domain/ports/repositories/refund-repository';
import { Refund } from '../../../domain/entities/refund';
import { RepositoryError } from '../../../domain/errors/repository-error';
import type { DrizzleDb } from './client';
import { refunds } from './schema';
import { toDomain, toRow } from './mappers/refund.mapper';
import { describeCause } from './describe-cause';

export class DrizzleRefundRepository implements RefundRepository {
  constructor(private readonly db: DrizzleDb) {}

  save(refund: Refund): ResultAsync<void, RepositoryError> {
    const row = toRow(refund);
    return ResultAsync.fromPromise(
      this.db
        .insert(refunds)
        .values(row)
        .onConflictDoUpdate({ target: refunds.id, set: row })
        .then(() => undefined),
      (cause) => new RepositoryError(`Failed to save refund ${refund.id}: ${describeCause(cause)}`),
    );
  }

  findByTicketId(ticketId: string): ResultAsync<Refund | null, RepositoryError> {
    return ResultAsync.fromPromise(
      this.db.select().from(refunds).where(eq(refunds.ticketId, ticketId)).limit(1),
      (cause) =>
        new RepositoryError(
          `Failed to find refund for ticket ${ticketId}: ${describeCause(cause)}`,
        ),
    ).map((rows) => (rows[0] ? toDomain(rows[0]) : null));
  }
}
