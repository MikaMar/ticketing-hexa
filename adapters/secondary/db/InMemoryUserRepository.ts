import type { UserRepository } from '../../../domain/ports/UserRepository'
import type { User } from '../../../domain/entities/User'

export class InMemoryUserRepository implements UserRepository {
  private store = new Map<string, User>()

  seed(user: User): void { this.store.set(user.id, user) }
  async findById(id: string): Promise<User | null> { return this.store.get(id) ?? null }
}
