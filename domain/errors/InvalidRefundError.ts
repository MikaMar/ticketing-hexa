import { DomainError } from './DomainError'

export class InvalidRefundError extends DomainError {
  constructor(message: string) {
    super(message)
  }
}
