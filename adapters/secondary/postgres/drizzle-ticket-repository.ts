import { and, eq } from 'drizzle-orm';
import { ResultAsync } from 'neverthrow';
import type { TicketRepository } from '../../../domain/ports/repositories/ticket-repository';
import { Ticket } from '../../../domain/entities/ticket';
import { RepositoryError } from '../../../domain/errors/repository-error';
import type { DrizzleDb } from './client';
import { tickets } from './schema';
import { toDomain, toRow } from './mappers/ticket.mapper';
import { describeCause } from './describe-cause';

export class DrizzleTicketRepository implements TicketRepository {
  constructor(private readonly db: DrizzleDb) {}

  findById(id: string): ResultAsync<Ticket | null, RepositoryError> {
    return ResultAsync.fromPromise(
      this.db.select().from(tickets).where(eq(tickets.id, id)).limit(1),
      (cause) => new RepositoryError(`Failed to find ticket ${id}: ${describeCause(cause)}`),
    ).map((rows) => (rows[0] ? toDomain(rows[0]) : null));
  }

  findByEventIdAndUserId(
    eventId: string,
    userId: string,
  ): ResultAsync<Ticket | null, RepositoryError> {
    return ResultAsync.fromPromise(
      this.db
        .select()
        .from(tickets)
        .where(and(eq(tickets.eventId, eventId), eq(tickets.userId, userId)))
        .limit(1),
      (cause) =>
        new RepositoryError(
          `Failed to find ticket for event ${eventId} and user ${userId}: ${describeCause(cause)}`,
        ),
    ).map((rows) => (rows[0] ? toDomain(rows[0]) : null));
  }

  save(ticket: Ticket): ResultAsync<void, RepositoryError> {
    const row = toRow(ticket);
    return ResultAsync.fromPromise(
      this.db
        .insert(tickets)
        .values(row)
        .onConflictDoUpdate({ target: tickets.id, set: row })
        .then(() => undefined),
      (cause) => new RepositoryError(`Failed to save ticket ${ticket.id}: ${describeCause(cause)}`),
    );
  }
}
