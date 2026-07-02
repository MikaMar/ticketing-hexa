import { Command } from 'commander'
import type { BuyTicketUseCase } from '../../../../domain/use-cases/ticket/BuyTicketUseCase'
import { DomainError } from '../../../../domain/errors/DomainError'

export function makeBuyTicketCommand(buyTicketUseCase: BuyTicketUseCase): Command {
  return new Command('buy-ticket')
    .description('Purchase a ticket for an event')
    .requiredOption('--user-id <userId>', 'ID of the user purchasing the ticket')
    .requiredOption('--event-id <eventId>', 'ID of the event')
    .action(async (options: { userId: string; eventId: string }) => {
      try {
        const purchasedTicket = await buyTicketUseCase.execute({
          userId: options.userId,
          eventId: options.eventId,
        })
        console.log('Ticket purchased successfully:')
        console.log(JSON.stringify(purchasedTicket, null, 2))
      } catch (error) {
        if (error instanceof DomainError) {
          console.error(`Error: ${error.message}`)
          process.exit(1)
        }
        throw error
      }
    })
}
