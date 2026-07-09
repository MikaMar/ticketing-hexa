export const TYPES = {
  IdGenerator: Symbol.for('IdGenerator'),
  Clock: Symbol.for('Clock'),
  Logger: Symbol.for('Logger'),
  EventRepository: Symbol.for('EventRepository'),
  UserRepository: Symbol.for('UserRepository'),
  TicketRepository: Symbol.for('TicketRepository'),
  RefundRepository: Symbol.for('RefundRepository'),
  BuyTicketUnitOfWork: Symbol.for('BuyTicketUnitOfWork'),
  RefundUnitOfWork: Symbol.for('RefundUnitOfWork'),
  RefundIssuer: Symbol.for('RefundIssuer'),
  BuyTicketUseCase: Symbol.for('BuyTicketUseCase'),
  CancelTicketUseCase: Symbol.for('CancelTicketUseCase'),
} as const;
