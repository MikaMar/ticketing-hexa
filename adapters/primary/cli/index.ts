import { Command } from 'commander'
import { buyTicket, cancelTicket } from '../../../bootstrap/index'
import { makeBuyTicketCommand } from './commands/buy-ticket'
import { makeCancelTicketCommand } from './commands/cancel-ticket'

const program = new Command()
  .name('ticketing')
  .description('Ticketing CLI')
  .version('1.0.0')

program.addCommand(makeBuyTicketCommand(buyTicket))
program.addCommand(makeCancelTicketCommand(cancelTicket))

program.parseAsync(process.argv)
