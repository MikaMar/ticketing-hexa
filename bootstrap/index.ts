import { InMemoryEventRepository } from '../adapters/secondary/db/InMemoryEventRepository'
import { InMemoryUserRepository } from '../adapters/secondary/db/InMemoryUserRepository'
import { InMemoryTicketRepository } from '../adapters/secondary/db/InMemoryTicketRepository'
import { BuyTicketUseCase } from '../domain/use-cases/BuyTicketUseCase'
import { Event } from '../domain/entities/Event'
import { User } from '../domain/entities/User'
import { Email } from '../domain/value-objects/Email'
import { Organization } from '../domain/entities/Organization'

const idGenerator = { generate: () => crypto.randomUUID() }
const clock = { now: () => new Date() }

const eventRepository = new InMemoryEventRepository()
const userRepository = new InMemoryUserRepository()
const ticketRepository = new InMemoryTicketRepository()

// seed data de démo
const demoOrganization = new Organization('org-1', 'Shotgun')
const demoEvent = new Event('event-1', 'Techno Night', demoOrganization.id, 200, 200, new Date('2026-12-31'))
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
