import { Command } from 'commander';
import type { BuyTicketUseCase } from '../../../../domain/use-cases/ticket/buy-ticket-use-case';

export function makeBuyTicketCommand(buyTicketUseCase: BuyTicketUseCase): Command {
  return new Command('buy-ticket')
    .description('Purchase a ticket for an event')
    .requiredOption('--user-id <userId>', 'ID of the user purchasing the ticket')
    .requiredOption('--event-id <eventId>', 'ID of the event')
    .action(async (options: { userId: string; eventId: string }) => {
      const result = await buyTicketUseCase.execute({
        userId: options.userId,
        eventId: options.eventId,
      });

      if (result.isErr()) {
        console.error(`Error: ${result.error.message}`);
        process.exit(1);
      }

      console.log('Ticket purchased successfully:');
      console.log(JSON.stringify(result.value, null, 2));
    });
}
