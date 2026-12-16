-- Names of the people coming with the guest, as a JSON list. Optional, so it
-- can hold fewer names than party_size - 1; NULL when none were given.
ALTER TABLE rsvps
  ADD COLUMN companions TEXT NULL AFTER party_size,
  ADD CONSTRAINT ck_rsvps_companions CHECK (companions IS NULL OR JSON_VALID(companions));

INSERT IGNORE INTO schema_migrations (version) VALUES ('004_companions');
