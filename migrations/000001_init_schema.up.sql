-- Custom Domains Table
CREATE TABLE IF NOT EXISTS custom_domains (
    id BIGSERIAL PRIMARY KEY,
    domain VARCHAR(255) NOT NULL UNIQUE,
    verification_token VARCHAR(64) NOT NULL,
    is_verified BOOLEAN NOT NULL DEFAULT FALSE,
    verified_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Links Table
CREATE TABLE IF NOT EXISTS links (
    id BIGSERIAL PRIMARY KEY,
    domain_id BIGINT REFERENCES custom_domains(id) ON DELETE CASCADE,
    short_code VARCHAR(32) NOT NULL,
    original_url TEXT NOT NULL,
    title VARCHAR(255),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    clicks_count BIGINT NOT NULL DEFAULT 0,
    expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Unique index per domain + short_code (supports multi-tenant custom domains & default domain)
CREATE UNIQUE INDEX IF NOT EXISTS idx_links_domain_short_code ON links (COALESCE(domain_id, 0), short_code);
CREATE INDEX IF NOT EXISTS idx_links_created_at ON links (created_at DESC);

-- Clicks Table (Raw granular event stream for analytics)
CREATE TABLE IF NOT EXISTS clicks (
    id BIGSERIAL PRIMARY KEY,
    link_id BIGINT NOT NULL REFERENCES links(id) ON DELETE CASCADE,
    clicked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    referrer VARCHAR(512) DEFAULT 'Direct',
    country VARCHAR(2) DEFAULT 'XX',
    city VARCHAR(128) DEFAULT 'Unknown',
    browser VARCHAR(64) DEFAULT 'Other',
    os VARCHAR(64) DEFAULT 'Other',
    device_type VARCHAR(32) DEFAULT 'desktop',
    is_unique BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE INDEX IF NOT EXISTS idx_clicks_link_id_clicked_at ON clicks (link_id, clicked_at DESC);
CREATE INDEX IF NOT EXISTS idx_clicks_clicked_at ON clicks (clicked_at);

-- Daily Aggregations Table
CREATE TABLE IF NOT EXISTS link_stats_daily (
    link_id BIGINT NOT NULL REFERENCES links(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    total_clicks INT NOT NULL DEFAULT 0,
    unique_clicks INT NOT NULL DEFAULT 0,
    PRIMARY KEY (link_id, date)
);
