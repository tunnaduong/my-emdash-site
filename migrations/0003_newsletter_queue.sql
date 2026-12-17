ALTER TABLE newsletter_delivery ADD COLUMN attempts INTEGER NOT NULL DEFAULT 0;
ALTER TABLE newsletter_delivery ADD COLUMN due INTEGER;
CREATE INDEX newsletter_due ON newsletter_delivery(due) WHERE due IS NOT NULL;
