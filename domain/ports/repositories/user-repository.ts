import type { ResultAsync } from 'neverthrow';
import type { User } from '../../entities/user';
import type { RepositoryError } from '../../errors/repository-error';

export interface UserRepository {
  findById(id: string): ResultAsync<User | null, RepositoryError>;
}
