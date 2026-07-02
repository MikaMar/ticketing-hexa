import { Command } from 'commander'
import type { CancelTicketUseCase } from '../../../../domain/use-cases/ticket/CancelTicketUseCase'
import { DomainError } from '../../../../domain/errors/DomainError'

export function makeCancelTicketCommand(cancelTicketUseCase: CancelTicketUseCase): Command {
  return new Command('cancel-ticket')
    .description('Cancel a ticket and issue any applicable refund')
    .requiredOption('--ticket-id <ticketId>', 'ID of the ticket to cancel')
    .action(async (options: { ticketId: string }) => {
      try {
        const cancelledTicket = await cancelTicketUseCase.execute({ ticketId: options.ticketId })
        console.log('Ticket cancelled successfully:')
        console.log(JSON.stringify(cancelledTicket, null, 2))
      } catch (error) {
        if (error instanceof DomainError) {
          console.error(`Error: ${error.message}`)
          process.exit(1)
        }
        throw error
      }
    })
}
