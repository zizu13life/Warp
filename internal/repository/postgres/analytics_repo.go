package postgres

import (
	"context"
	"fmt"

	"github.com/distributed-url-shortener/internal/domain"
	"github.com/jackc/pgx/v5/pgxpool"
)

type AnalyticsRepository struct {
	pool *pgxpool.Pool
}

func NewAnalyticsRepository(pool *pgxpool.Pool) *AnalyticsRepository {
	return &AnalyticsRepository{pool: pool}
}

// GetSummary returns total clicks and unique visitors for a link.
func (r *AnalyticsRepository) GetSummary(ctx context.Context, linkID int64) (int64, int64, error) {
	query := `
		SELECT
			COUNT(*) AS total_clicks,
			COUNT(*) FILTER (WHERE is_unique = TRUE) AS unique_visitors
		FROM clicks
		WHERE link_id = $1
	`
	var total, unique int64
	err := r.pool.QueryRow(ctx, query, linkID).Scan(&total, &unique)
	if err != nil {
		return 0, 0, fmt.Errorf("analytics: failed to get summary for link %d: %w", linkID, err)
	}
	return total, unique, nil
}

// GetTimeseries returns daily click and unique visitor counts for the last N days.
func (r *AnalyticsRepository) GetTimeseries(ctx context.Context, linkID int64, days int) ([]domain.TimeseriesPoint, error) {
	if days <= 0 {
		days = 7
	}
	query := `
		SELECT
			TO_CHAR(DATE_TRUNC('day', clicked_at), 'YYYY-MM-DD') AS date,
			COUNT(*)                                              AS clicks,
			COUNT(*) FILTER (WHERE is_unique = TRUE)             AS unique
		FROM clicks
		WHERE link_id = $1
		  AND clicked_at >= NOW() - ($2 || ' days')::INTERVAL
		GROUP BY DATE_TRUNC('day', clicked_at)
		ORDER BY DATE_TRUNC('day', clicked_at) ASC
	`
	rows, err := r.pool.Query(ctx, query, linkID, days)
	if err != nil {
		return nil, fmt.Errorf("analytics: failed to get timeseries for link %d: %w", linkID, err)
	}
	defer rows.Close()

	points := make([]domain.TimeseriesPoint, 0)
	for rows.Next() {
		var p domain.TimeseriesPoint
		if err := rows.Scan(&p.Date, &p.Clicks, &p.Unique); err != nil {
			return nil, err
		}
		points = append(points, p)
	}
	return points, nil
}

// GetTopReferrers returns top N referrer sources.
func (r *AnalyticsRepository) GetTopReferrers(ctx context.Context, linkID int64, limit int) ([]domain.ReferrerStat, error) {
	if limit <= 0 {
		limit = 10
	}
	query := `
		SELECT referrer, COUNT(*) AS clicks
		FROM clicks
		WHERE link_id = $1
		GROUP BY referrer
		ORDER BY clicks DESC
		LIMIT $2
	`
	rows, err := r.pool.Query(ctx, query, linkID, limit)
	if err != nil {
		return nil, fmt.Errorf("analytics: failed to get top referrers: %w", err)
	}
	defer rows.Close()

	stats := make([]domain.ReferrerStat, 0)
	for rows.Next() {
		var s domain.ReferrerStat
		if err := rows.Scan(&s.Referrer, &s.Clicks); err != nil {
			return nil, err
		}
		stats = append(stats, s)
	}
	return stats, nil
}

// GetCountryBreakdown returns click counts by country.
func (r *AnalyticsRepository) GetCountryBreakdown(ctx context.Context, linkID int64, limit int) ([]domain.CountryStat, error) {
	if limit <= 0 {
		limit = 10
	}
	query := `
		SELECT country, COUNT(*) AS clicks
		FROM clicks
		WHERE link_id = $1
		GROUP BY country
		ORDER BY clicks DESC
		LIMIT $2
	`
	rows, err := r.pool.Query(ctx, query, linkID, limit)
	if err != nil {
		return nil, fmt.Errorf("analytics: failed to get country breakdown: %w", err)
	}
	defer rows.Close()

	stats := make([]domain.CountryStat, 0)
	for rows.Next() {
		var s domain.CountryStat
		if err := rows.Scan(&s.Country, &s.Clicks); err != nil {
			return nil, err
		}
		stats = append(stats, s)
	}
	return stats, nil
}

// GetDeviceBreakdown returns click counts by device type.
func (r *AnalyticsRepository) GetDeviceBreakdown(ctx context.Context, linkID int64) ([]domain.DeviceStat, error) {
	query := `
		SELECT device_type, COUNT(*) AS clicks
		FROM clicks
		WHERE link_id = $1
		GROUP BY device_type
		ORDER BY clicks DESC
	`
	rows, err := r.pool.Query(ctx, query, linkID)
	if err != nil {
		return nil, fmt.Errorf("analytics: failed to get device breakdown: %w", err)
	}
	defer rows.Close()

	stats := make([]domain.DeviceStat, 0)
	for rows.Next() {
		var s domain.DeviceStat
		if err := rows.Scan(&s.Device, &s.Clicks); err != nil {
			return nil, err
		}
		stats = append(stats, s)
	}
	return stats, nil
}

// GetBrowserBreakdown returns click counts by browser.
func (r *AnalyticsRepository) GetBrowserBreakdown(ctx context.Context, linkID int64) ([]domain.BrowserStat, error) {
	query := `
		SELECT browser, COUNT(*) AS clicks
		FROM clicks
		WHERE link_id = $1
		GROUP BY browser
		ORDER BY clicks DESC
	`
	rows, err := r.pool.Query(ctx, query, linkID)
	if err != nil {
		return nil, fmt.Errorf("analytics: failed to get browser breakdown: %w", err)
	}
	defer rows.Close()

	stats := make([]domain.BrowserStat, 0)
	for rows.Next() {
		var s domain.BrowserStat
		if err := rows.Scan(&s.Browser, &s.Clicks); err != nil {
			return nil, err
		}
		stats = append(stats, s)
	}
	return stats, nil
}

// GetOSBreakdown returns click counts by OS.
func (r *AnalyticsRepository) GetOSBreakdown(ctx context.Context, linkID int64) ([]domain.OSStat, error) {
	query := `
		SELECT os, COUNT(*) AS clicks
		FROM clicks
		WHERE link_id = $1
		GROUP BY os
		ORDER BY clicks DESC
	`
	rows, err := r.pool.Query(ctx, query, linkID)
	if err != nil {
		return nil, fmt.Errorf("analytics: failed to get os breakdown: %w", err)
	}
	defer rows.Close()

	stats := make([]domain.OSStat, 0)
	for rows.Next() {
		var s domain.OSStat
		if err := rows.Scan(&s.OS, &s.Clicks); err != nil {
			return nil, err
		}
		stats = append(stats, s)
	}
	return stats, nil
}

// GetUTMCampaigns returns top UTM campaigns.
func (r *AnalyticsRepository) GetUTMCampaigns(ctx context.Context, linkID int64, limit int) ([]domain.UTMStat, error) {
	if limit <= 0 {
		limit = 10
	}
	query := `
		SELECT utm_campaign, COUNT(*) AS clicks
		FROM clicks
		WHERE link_id = $1 AND utm_campaign IS NOT NULL AND utm_campaign != ''
		GROUP BY utm_campaign
		ORDER BY clicks DESC
		LIMIT $2
	`
	rows, err := r.pool.Query(ctx, query, linkID, limit)
	if err != nil {
		return nil, fmt.Errorf("analytics: failed to get UTM campaigns: %w", err)
	}
	defer rows.Close()

	stats := make([]domain.UTMStat, 0)
	for rows.Next() {
		var s domain.UTMStat
		if err := rows.Scan(&s.Name, &s.Clicks); err != nil {
			return nil, err
		}
		stats = append(stats, s)
	}
	return stats, nil
}

// GetUTMSources returns top UTM sources.
func (r *AnalyticsRepository) GetUTMSources(ctx context.Context, linkID int64, limit int) ([]domain.UTMStat, error) {
	if limit <= 0 {
		limit = 10
	}
	query := `
		SELECT utm_source, COUNT(*) AS clicks
		FROM clicks
		WHERE link_id = $1 AND utm_source IS NOT NULL AND utm_source != ''
		GROUP BY utm_source
		ORDER BY clicks DESC
		LIMIT $2
	`
	rows, err := r.pool.Query(ctx, query, linkID, limit)
	if err != nil {
		return nil, fmt.Errorf("analytics: failed to get UTM sources: %w", err)
	}
	defer rows.Close()

	stats := make([]domain.UTMStat, 0)
	for rows.Next() {
		var s domain.UTMStat
		if err := rows.Scan(&s.Name, &s.Clicks); err != nil {
			return nil, err
		}
		stats = append(stats, s)
	}
	return stats, nil
}

// GetUTMMediums returns top UTM mediums.
func (r *AnalyticsRepository) GetUTMMediums(ctx context.Context, linkID int64, limit int) ([]domain.UTMStat, error) {
	if limit <= 0 {
		limit = 10
	}
	query := `
		SELECT utm_medium, COUNT(*) AS clicks
		FROM clicks
		WHERE link_id = $1 AND utm_medium IS NOT NULL AND utm_medium != ''
		GROUP BY utm_medium
		ORDER BY clicks DESC
		LIMIT $2
	`
	rows, err := r.pool.Query(ctx, query, linkID, limit)
	if err != nil {
		return nil, fmt.Errorf("analytics: failed to get UTM mediums: %w", err)
	}
	defer rows.Close()

	stats := make([]domain.UTMStat, 0)
	for rows.Next() {
		var s domain.UTMStat
		if err := rows.Scan(&s.Name, &s.Clicks); err != nil {
			return nil, err
		}
		stats = append(stats, s)
	}
	return stats, nil
}
