INSERT INTO organizations (id, name) VALUES ('org-1', 'Demo Organization')
  ON CONFLICT (id) DO NOTHING;

INSERT INTO events (id, name, organization_id, capacity, available_seats, date, price_in_cents, refund_enabled, refund_percentage)
  VALUES ('event-1', 'Demo Concert', 'org-1', 100, 100, now() + interval '30 days', 2500, true, 80)
  ON CONFLICT (id) DO NOTHING;

INSERT INTO users (id, email, name) VALUES ('user-1', 'demo@example.com', 'Demo User')
  ON CONFLICT (id) DO NOTHING;
