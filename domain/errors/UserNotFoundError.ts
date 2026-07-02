import { DomainError } from './DomainError'

export class UserNotFoundError extends DomainError {
  constructor(userId: string) {
    super(`User not found: ${userId}`)
  }
}
