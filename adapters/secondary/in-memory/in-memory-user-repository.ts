import { okAsync, type ResultAsync } from 'neverthrow';
import type { UserRepository } from '../../../domain/ports/repositories/user-repository';
import type { User } from '../../../domain/entities/user';
import type { RepositoryError } from '../../../domain/errors/repository-error';

export class InMemoryUserRepository implements UserRepository {
  private store = new Map<string, User>();

  seed(user: User): void {
    this.store.set(user.id, user);
  }

  findById(id: string): ResultAsync<User | null, RepositoryError> {
    return okAsync(this.store.get(id) ?? null);
  }

  /** Transactional support (see InMemoryUnitOfWork). */
  snapshot(): Map<string, User> {
    return new Map(this.store);
  }
  restore(snapshot: Map<string, User>): void {
    this.store = snapshot;
  }
}
