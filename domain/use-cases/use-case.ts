import type { Result } from 'neverthrow';

export interface UseCase<TCommand, TResult, TError> {
  execute(command: TCommand): Promise<Result<TResult, TError>>;
}
