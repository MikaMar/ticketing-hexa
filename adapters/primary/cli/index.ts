import { Command } from 'commander'
import { buyTicket } from '../../../bootstrap/index'
import { makeBuyTicketCommand } from './commands/buyTicket'

const program = new Command()
  .name('ticketing')
  .description('Ticketing CLI')
  .version('1.0.0')

program.addCommand(makeBuyTicketCommand(buyTicket))

program.parseAsync(process.argv)
