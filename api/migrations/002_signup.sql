-- Explicit account creation: the name entered on the sign-up form travels
-- with the one-time link and is saved when the account is created.
ALTER TABLE login_tokens
  ADD COLUMN intent ENUM('signin', 'signup') NOT NULL DEFAULT 'signin' AFTER email,
  ADD COLUMN display_name VARCHAR(120) NULL AFTER intent;

INSERT IGNORE INTO schema_migrations (version) VALUES ('002_signup');
