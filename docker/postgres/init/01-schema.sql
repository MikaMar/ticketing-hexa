CREATE TABLE IF NOT EXISTS events (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  organization_id TEXT NOT NULL,
  capacity INTEGER NOT NULL,
  available_seats INTEGER NOT NULL,
  date TIMESTAMP NOT NULL,
  price_in_cents INTEGER NOT NULL,
  refund_enabled BOOLEAN NOT NULL DEFAULT false,
  refund_percentage INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS organizations (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS tickets (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  status TEXT NOT NULL,
  purchased_at TIMESTAMP NOT NULL,
  price_paid_in_cents INTEGER NOT NULL,
  fees_in_cents INTEGER NOT NULL DEFAULT 0,
  rebate_amount_in_cents INTEGER NOT NULL DEFAULT 0,
  rebate_beneficiary TEXT,
  cancelled_at TIMESTAMP
);

CREATE TABLE IF NOT EXISTS refunds (
  id TEXT PRIMARY KEY,
  ticket_id TEXT NOT NULL,
  reason TEXT NOT NULL,
  amount_in_cents INTEGER NOT NULL,
  rebate_reclaimed_amount_in_cents INTEGER NOT NULL,
  created_at TIMESTAMP NOT NULL
);

CREATE TABLE IF NOT EXISTS outbox_messages (
  id TEXT PRIMARY KEY,
  event_type TEXT NOT NULL,
  payload JSONB NOT NULL,
  created_at TIMESTAMP NOT NULL,
  processed_at TIMESTAMP
);
