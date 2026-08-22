-- Migration: Add targeting_rules JSONB column to links table for geo/device smart routing
ALTER TABLE links
ADD COLUMN IF NOT EXISTS targeting_rules JSONB NOT NULL DEFAULT '[]';

-- Index for fast JSONB queries
CREATE INDEX IF NOT EXISTS idx_links_targeting_rules ON links USING GIN (targeting_rules);
