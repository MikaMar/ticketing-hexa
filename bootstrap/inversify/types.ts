export const TYPES = {
  IdGenerator: Symbol.for('IdGenerator'),
  Clock: Symbol.for('Clock'),
  EventRepository: Symbol.for('EventRepository'),
  UserRepository: Symbol.for('UserRepository'),
  TicketRepository: Symbol.for('TicketRepository'),
  RefundRepository: Symbol.for('RefundRepository'),
  OutboxRepository: Symbol.for('OutboxRepository'),
  UnitOfWork: Symbol.for('UnitOfWork'),
  RefundIssuer: Symbol.for('RefundIssuer'),
  OutboxDispatcher: Symbol.for('OutboxDispatcher'),
  BuyTicketUseCase: Symbol.for('BuyTicketUseCase'),
  CancelTicketUseCase: Symbol.for('CancelTicketUseCase'),
} as const
