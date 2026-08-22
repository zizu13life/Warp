-- Migration: Add tags TEXT[] array column to links table
ALTER TABLE links
ADD COLUMN IF NOT EXISTS tags TEXT[] NOT NULL DEFAULT '{}';

-- GIN index for super-fast array containment tag searches
CREATE INDEX IF NOT EXISTS idx_links_tags ON links USING GIN (tags);
