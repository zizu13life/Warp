-- Migration: Add password protection and custom expired fallback URL to links table
ALTER TABLE links
ADD COLUMN IF NOT EXISTS password_hash TEXT,
ADD COLUMN IF NOT EXISTS is_password_protected BOOLEAN NOT NULL DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS expired_url VARCHAR(4096);
