import { buyTicket } from '../../../bootstrap'
import { buyTicketRoute } from '../../../adapters/primary/http/routes/buyTicket'

export const POST = buyTicketRoute(buyTicket)
