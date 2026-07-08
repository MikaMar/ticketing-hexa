import { cancelTicket, refundRepository } from '../../../../../bootstrap'
import { cancelTicketRoute } from '../../../../../adapters/primary/http/routes/cancelTicket'

const handleCancelTicket = cancelTicketRoute(cancelTicket, refundRepository)

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return handleCancelTicket(request, id)
}
