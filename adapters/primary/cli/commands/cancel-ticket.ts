import { Command } from 'commander';
import type { CancelTicketUseCase } from '../../../../domain/use-cases/ticket/cancel-ticket-use-case';

export function makeCancelTicketCommand(cancelTicketUseCase: CancelTicketUseCase): Command {
  return new Command('cancel-ticket')
    .description('Cancel a ticket and issue any applicable refund')
    .requiredOption('--ticket-id <ticketId>', 'ID of the ticket to cancel')
    .action(async (options: { ticketId: string }) => {
      const result = await cancelTicketUseCase.execute({ ticketId: options.ticketId });

      if (result.isErr()) {
        console.error(`Error: ${result.error.message}`);
        process.exit(1);
      }

      console.log('Ticket cancelled successfully:');
      console.log(JSON.stringify(result.value, null, 2));
    });
}
