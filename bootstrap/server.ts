import { serve } from '@hono/node-server'
import { buildApp } from '../adapters/primary/http/app'
import { buyTicket } from './index'

const port = Number(process.env['PORT'] ?? 3000)
const app = buildApp({ buyTicket })

serve({ fetch: app.fetch, port }, () => {
  console.log(`Server running on http://localhost:${port}`)
})
