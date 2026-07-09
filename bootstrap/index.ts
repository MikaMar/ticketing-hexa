import { idGenerator, clock, db, eventRepository, organizationRepository } from './shared';
import { buildTicketModule } from './ticket';
import { buildOrganizationModule } from './organization';
import { buildEventModule } from './event';

const ticketModule = buildTicketModule({ idGenerator, clock, db });
const organizationModule = buildOrganizationModule({ idGenerator, organizationRepository });
const eventModule = buildEventModule({ idGenerator, eventRepository, organizationRepository });

export const buyTicket = ticketModule.buyTicket;
export const cancelTicket = ticketModule.cancelTicket;
export const refundRepository = ticketModule.refundRepository;
export const createOrganization = organizationModule.createOrganization;
export const getOrganization = organizationModule.getOrganization;
export const createEvent = eventModule.createEvent;
export const getEvent = eventModule.getEvent;
