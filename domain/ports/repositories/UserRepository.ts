import type { ResultAsync } from 'neverthrow'
import type { User } from '../../entities/User'
import type { RepositoryError } from '../../errors/RepositoryError'

export interface UserRepository {
  findById(id: string): ResultAsync<User | null, RepositoryError>
}
