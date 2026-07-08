import { pgTable, text, integer, boolean, timestamp } from 'drizzle-orm/pg-core'

export const events = pgTable('events', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  organizationId: text('organization_id').notNull(),
  capacity: integer('capacity').notNull(),
  availableSeats: integer('available_seats').notNull(),
  date: timestamp('date', { mode: 'date' }).notNull(),
  priceInCents: integer('price_in_cents').notNull(),
  refundEnabled: boolean('refund_enabled').notNull().default(false),
  refundPercentage: integer('refund_percentage').notNull().default(0),
})
