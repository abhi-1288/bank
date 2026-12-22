-- Keep newly-created customer records real by default and store their contact
-- fields relationally for the PostgreSQL identity repositories.
ALTER TABLE banking.customers
  ADD COLUMN IF NOT EXISTS email varchar(254);

ALTER TABLE banking.customers
  ADD COLUMN IF NOT EXISTS mobile varchar(24);

ALTER TABLE banking.customers
  ALTER COLUMN is_synthetic SET DEFAULT false;
