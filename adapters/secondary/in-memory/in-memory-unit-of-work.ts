import { err, type Result } from 'neverthrow';
import type { UnitOfWork } from '../../../domain/ports/unit-of-work';
import { RepositoryError } from '../../../domain/errors/repository-error';

/** Transactional support implemented by every In-Memory repository. */
export interface Snapshottable {
  snapshot(): unknown;
  restore(snapshot: never): void;
}

/**
 * In-memory implementation of the UnitOfWork port.
 *
 * - Isolation: transactions are serialized through an async queue scoped to
 *   this instance — the in-memory equivalent of `SELECT ... FOR UPDATE` /
 *   SERIALIZABLE. No two transactions run through the same UnitOfWork can
 *   interleave between a read and a subsequent write.
 * - Atomicity: each repository passed in is snapshotted when the
 *   transaction starts and restored if the work resolves with `err` or
 *   throws, so partial writes are never observable outside a failed
 *   transaction.
 *
 * Only the repositories a feature actually needs are passed in `repos` —
 * this instance never touches repositories outside that set.
 */
export function createInMemoryUnitOfWork<TContext extends Record<string, Snapshottable>>(
  repos: TContext,
): UnitOfWork<TContext> {
  let queue: Promise<unknown> = Promise.resolve();

  return {
    run<T, E>(
      work: (tx: TContext) => Promise<Result<T, E>>,
    ): Promise<Result<T, E | RepositoryError>> {
      const execution = queue.then(() => runExclusive(repos, work));
      // Keep the queue alive whatever the outcome of this transaction.
      queue = execution.then(
        () => undefined,
        () => undefined,
      );
      return execution;
    },
  };
}

async function runExclusive<TContext extends Record<string, Snapshottable>, T, E>(
  repos: TContext,
  work: (tx: TContext) => Promise<Result<T, E>>,
): Promise<Result<T, E | RepositoryError>> {
  const snapshots = new Map<string, unknown>();
  for (const [key, repo] of Object.entries(repos)) {
    snapshots.set(key, repo.snapshot());
  }

  const rollback = (): void => {
    for (const [key, repo] of Object.entries(repos)) {
      repo.restore(snapshots.get(key) as never);
    }
  };

  try {
    const result = await work(repos);
    if (result.isErr()) {
      rollback();
    }
    return result;
  } catch (cause) {
    rollback();
    const message = cause instanceof Error ? cause.message : String(cause);
    return err(new RepositoryError(`Transaction aborted: ${message}`));
  }
}
