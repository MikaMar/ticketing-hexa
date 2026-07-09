import type { Result } from 'neverthrow'
import type { RepositoryError } from '../errors/repository-error'

/**
 * Runs `work` atomically and in isolation against `TContext` — the set of
 * repositories a specific feature needs, not a fixed global set.
 *
 * - Commits when `work` resolves with `ok`.
 * - Rolls back every write performed through the context when `work`
 *   resolves with `err` or throws (the throw is surfaced as a RepositoryError).
 *
 * No concurrent transaction can interleave between a read and a subsequent
 * write performed through the context (the in-memory adapter serializes
 * transactions; a SQL adapter would use row locking / SERIALIZABLE).
 */
export interface UnitOfWork<TContext> {
  run<T, E>(
    work: (tx: TContext) => Promise<Result<T, E>>,
  ): Promise<Result<T, E | RepositoryError>>
}
