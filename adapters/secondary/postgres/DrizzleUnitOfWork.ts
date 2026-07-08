import { err, type Result } from 'neverthrow'
import type { TransactionContext, UnitOfWork } from '../../../domain/ports/UnitOfWork'
import { RepositoryError } from '../../../domain/errors/RepositoryError'
import type { DrizzleDb } from './client'
import { DrizzleEventRepository } from './DrizzleEventRepository'
import { DrizzleUserRepository } from './DrizzleUserRepository'
import { DrizzleTicketRepository } from './DrizzleTicketRepository'

class RollbackSignal {
  constructor(readonly result: Result<unknown, unknown>) {}
}

export class DrizzleUnitOfWork implements UnitOfWork {
  constructor(private readonly db: DrizzleDb) {}

  async run<T, E>(
    work: (tx: TransactionContext) => Promise<Result<T, E>>,
  ): Promise<Result<T, E | RepositoryError>> {
    try {
      return await this.db.transaction(async trx => {
        const result = await work({
          eventRepository: new DrizzleEventRepository(trx),
          userRepository: new DrizzleUserRepository(trx),
          ticketRepository: new DrizzleTicketRepository(trx),
        })
        if (result.isErr()) throw new RollbackSignal(result)
        return result
      })
    } catch (cause) {
      if (cause instanceof RollbackSignal) return cause.result as Result<T, E | RepositoryError>
      const message = cause instanceof Error ? cause.message : String(cause)
      return err(new RepositoryError(`Transaction aborted: ${message}`))
    }
  }
}
