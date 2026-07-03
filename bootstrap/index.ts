import { idGenerator, clock, eventRepository, organizationRepository } from './shared'
import { buildTicketModule } from './ticket'
import { buildOrganizationModule } from './organization'
import { buildEventModule } from './event'
import { Event } from '../domain/entities/Event'
import { User } from '../domain/entities/User'
import { Email } from '../domain/value-objects/Email'
import { Organization } from '../domain/entities/Organization'

const ticketModule = buildTicketModule({ idGenerator, clock, eventRepository })
const organizationModule = buildOrganizationModule({ idGenerator, organizationRepository })
const eventModule = buildEventModule({ idGenerator, eventRepository, organizationRepository })

// seed data de démo
const demoOrganization = new Organization('org-1', 'Shotgun')
const demoEvent = new Event('event-1', 'Techno Night', demoOrganization.id, 200, 200, new Date('2026-12-31'), 2000, true, 80)
const demoUser = new User('user-1', Email.create('alice@example.com'), 'Alice')

organizationRepository.seed(demoOrganization)
eventRepository.seed(demoEvent)
ticketModule.userRepository.seed(demoUser)

export const buyTicket = ticketModule.buyTicket
export const cancelTicket = ticketModule.cancelTicket
export const refundRepository = ticketModule.refundRepository
export const createOrganization = organizationModule.createOrganization
export const getOrganization = organizationModule.getOrganization
export const createEvent = eventModule.createEvent
export const getEvent = eventModule.getEvent
