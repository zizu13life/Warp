-- Migration: Add UTM campaign attribution columns to clicks table
ALTER TABLE clicks
ADD COLUMN IF NOT EXISTS utm_source   VARCHAR(255),
ADD COLUMN IF NOT EXISTS utm_medium   VARCHAR(255),
ADD COLUMN IF NOT EXISTS utm_campaign VARCHAR(255),
ADD COLUMN IF NOT EXISTS utm_term     VARCHAR(255),
ADD COLUMN IF NOT EXISTS utm_content  VARCHAR(255);

-- Indexes for lightning-fast campaign aggregations
CREATE INDEX IF NOT EXISTS idx_clicks_utm_source ON clicks(link_id, utm_source) WHERE utm_source IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_clicks_utm_campaign ON clicks(link_id, utm_campaign) WHERE utm_campaign IS NOT NULL;
