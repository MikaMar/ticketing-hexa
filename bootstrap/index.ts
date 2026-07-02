import { InMemoryEventRepository } from '../adapters/secondary/db/InMemoryEventRepository'
import { InMemoryUserRepository } from '../adapters/secondary/db/InMemoryUserRepository'
import { InMemoryTicketRepository } from '../adapters/secondary/db/InMemoryTicketRepository'
import { InMemoryRefundRepository } from '../adapters/secondary/db/InMemoryRefundRepository'
import { InMemoryOutboxRepository } from '../adapters/secondary/db/InMemoryOutboxRepository'
import { BuyTicketUseCase } from '../domain/use-cases/ticket/BuyTicketUseCase'
import { RefundIssuer } from '../domain/use-cases/ticket/RefundIssuer'
import { OutboxDispatcher } from '../domain/use-cases/ticket/OutboxDispatcher'
import { CancelTicketUseCase } from '../domain/use-cases/ticket/CancelTicketUseCase'
import { Event } from '../domain/entities/Event'
import { User } from '../domain/entities/User'
import { Email } from '../domain/value-objects/Email'
import { Organization } from '../domain/entities/Organization'

const idGenerator = { generate: () => crypto.randomUUID() }
const clock = { now: () => new Date() }

const eventRepository = new InMemoryEventRepository()
const userRepository = new InMemoryUserRepository()
const ticketRepository = new InMemoryTicketRepository()
export const refundRepository = new InMemoryRefundRepository()
const outboxRepository = new InMemoryOutboxRepository()

// seed data de démo
const demoOrganization = new Organization('org-1', 'Shotgun')
const demoEvent = new Event('event-1', 'Techno Night', demoOrganization.id, 200, 200, new Date('2026-12-31'), 2000, true, 80)
const demoUser = new User('user-1', Email.create('alice@example.com'), 'Alice')

eventRepository.seed(demoEvent)
userRepository.seed(demoUser)

export const buyTicket = new BuyTicketUseCase(
  eventRepository,
  userRepository,
  ticketRepository,
  idGenerator,
  clock,
)

const refundIssuer = new RefundIssuer(ticketRepository, eventRepository, refundRepository, idGenerator, clock)
const outboxDispatcher = new OutboxDispatcher(outboxRepository, refundIssuer)

export const cancelTicket = new CancelTicketUseCase(
  ticketRepository,
  outboxRepository,
  idGenerator,
  clock,
  outboxDispatcher,
)
