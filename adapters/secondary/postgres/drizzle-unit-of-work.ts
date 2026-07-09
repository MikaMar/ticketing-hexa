import { err, type Result } from 'neverthrow';
import type { UnitOfWork } from '../../../domain/ports/unit-of-work';
import { RepositoryError } from '../../../domain/errors/repository-error';
import type { DrizzleDb } from './client';

class RollbackSignal {
  constructor(readonly result: Result<unknown, unknown>) {}
}

export function createDrizzleUnitOfWork<TContext extends Record<string, unknown>>(
  db: DrizzleDb,
  factories: { [K in keyof TContext]: (trx: DrizzleDb) => TContext[K] },
): UnitOfWork<TContext> {
  return {
    async run<T, E>(
      work: (tx: TContext) => Promise<Result<T, E>>,
    ): Promise<Result<T, E | RepositoryError>> {
      try {
        return await db.transaction(async (trx) => {
          const context = {} as TContext;
          for (const key of Object.keys(factories) as (keyof TContext)[]) {
            context[key] = factories[key](trx);
          }
          const result = await work(context);
          if (result.isErr()) {
            throw new RollbackSignal(result);
          }
          return result;
        });
      } catch (cause) {
        if (cause instanceof RollbackSignal) {
          return cause.result as Result<T, E | RepositoryError>;
        }
        const message = cause instanceof Error ? cause.message : String(cause);
        return err(new RepositoryError(`Transaction aborted: ${message}`));
      }
    },
  };
}
