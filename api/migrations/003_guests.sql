-- The host's guest list. When an invitation's content has
-- rsvp.guestListOnly, only these guests can RSVP, each up to their own limit.
CREATE TABLE IF NOT EXISTS guests (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  invitation_id BIGINT UNSIGNED NOT NULL,
  name VARCHAR(120) NOT NULL,
  -- Comparable forms of the name (see api/src/GuestName.php). name_key is the
  -- full name; loose_key also ignores middle initials and titles.
  name_key VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,
  loose_key VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,
  -- People this guest may bring, not counting the guest.
  can_bring TINYINT UNSIGNED NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL,
  UNIQUE KEY uq_guests_name (invitation_id, name_key),
  KEY ix_guests_loose (invitation_id, loose_key),
  CONSTRAINT fk_guests_invitation FOREIGN KEY (invitation_id) REFERENCES invitations (id) ON DELETE CASCADE,
  CONSTRAINT ck_guests_can_bring CHECK (can_bring BETWEEN 0 AND 19)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- The listed guest a response belongs to; at most one response per guest.
-- Removing a guest from the list keeps their response.
ALTER TABLE rsvps
  ADD COLUMN guest_id BIGINT UNSIGNED NULL AFTER invitation_id,
  ADD UNIQUE KEY uq_rsvps_guest (guest_id),
  ADD CONSTRAINT fk_rsvps_guest FOREIGN KEY (guest_id) REFERENCES guests (id) ON DELETE SET NULL;

INSERT IGNORE INTO schema_migrations (version) VALUES ('003_guests');
