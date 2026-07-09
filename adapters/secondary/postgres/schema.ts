import { pgTable, text, integer, boolean, timestamp } from 'drizzle-orm/pg-core';
import type { TicketStatus, RebateBeneficiary } from '../../../domain/entities/ticket';
import type { RefundReason } from '../../../domain/entities/refund';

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
});

export const users = pgTable('users', {
  id: text('id').primaryKey(),
  email: text('email').notNull().unique(),
  name: text('name').notNull(),
});

export const organizations = pgTable('organizations', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
});

export const tickets = pgTable('tickets', {
  id: text('id').primaryKey(),
  eventId: text('event_id').notNull(),
  userId: text('user_id').notNull(),
  status: text('status').notNull().$type<TicketStatus>(),
  purchasedAt: timestamp('purchased_at', { mode: 'date' }).notNull(),
  pricePaidInCents: integer('price_paid_in_cents').notNull(),
  feesInCents: integer('fees_in_cents').notNull().default(0),
  rebateAmountInCents: integer('rebate_amount_in_cents').notNull().default(0),
  rebateBeneficiary: text('rebate_beneficiary').$type<RebateBeneficiary | null>(),
  cancelledAt: timestamp('cancelled_at', { mode: 'date' }),
});

export const refunds = pgTable('refunds', {
  id: text('id').primaryKey(),
  ticketId: text('ticket_id').notNull(),
  reason: text('reason').notNull().$type<RefundReason>(),
  amountInCents: integer('amount_in_cents').notNull(),
  rebateReclaimedAmountInCents: integer('rebate_reclaimed_amount_in_cents').notNull(),
  createdAt: timestamp('created_at', { mode: 'date' }).notNull(),
});
