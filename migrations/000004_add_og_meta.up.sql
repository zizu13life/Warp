-- Migration: Add OpenGraph social meta columns to links table
ALTER TABLE links
ADD COLUMN IF NOT EXISTS og_title       TEXT,
ADD COLUMN IF NOT EXISTS og_description TEXT,
ADD COLUMN IF NOT EXISTS og_image       TEXT;
