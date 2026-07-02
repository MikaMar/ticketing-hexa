import { DomainError } from './DomainError'

export class InvalidEventError extends DomainError {
  constructor(message: string) {
    super(message)
  }
}
