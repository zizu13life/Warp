package postgres

import (
	"context"
	"fmt"
	"strings"

	"github.com/distributed-url-shortener/internal/domain"
	"github.com/jackc/pgx/v5/pgxpool"
)

type ClickRepository struct {
	pool *pgxpool.Pool
}

func NewClickRepository(pool *pgxpool.Pool) *ClickRepository {
	return &ClickRepository{pool: pool}
}

// BatchInsert persists a slice of click records and updates link click counts in a single batch.
func (r *ClickRepository) BatchInsert(ctx context.Context, records []*domain.ClickRecord) error {
	if r == nil || r.pool == nil || len(records) == 0 {
		return nil
	}

	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return fmt.Errorf("failed to begin tx for click batch: %w", err)
	}
	defer func() {
		_ = tx.Rollback(ctx)
	}()

	// 1. Build multi-row INSERT query with UTM columns
	colsPerRow := 14
	valueStrings := make([]string, 0, len(records))
	valueArgs := make([]interface{}, 0, len(records)*colsPerRow)
	clickCountsByLink := make(map[int64]int64)

	for i, rec := range records {
		offset := i * colsPerRow
		placeholders := make([]string, colsPerRow)
		for p := 0; p < colsPerRow; p++ {
			placeholders[p] = fmt.Sprintf("$%d", offset+p+1)
		}
		valueStrings = append(valueStrings, fmt.Sprintf("(%s)", strings.Join(placeholders, ", ")))

		valueArgs = append(valueArgs,
			rec.LinkID,
			rec.ClickedAt,
			rec.Referrer,
			rec.Country,
			rec.City,
			rec.Browser,
			rec.OS,
			rec.DeviceType,
			rec.UTMSource,
			rec.UTMMedium,
			rec.UTMCampaign,
			rec.UTMTerm,
			rec.UTMContent,
			rec.IsUnique,
		)
		clickCountsByLink[rec.LinkID]++
	}

	insertQuery := fmt.Sprintf(`
		INSERT INTO clicks (
			link_id, clicked_at, referrer, country, city, browser, os, device_type,
			utm_source, utm_medium, utm_campaign, utm_term, utm_content, is_unique
		) VALUES %s
	`, strings.Join(valueStrings, ", "))

	if _, err := tx.Exec(ctx, insertQuery, valueArgs...); err != nil {
		return fmt.Errorf("failed to insert click batch: %w", err)
	}

	// 2. Increment links.clicks_count in batch for affected links
	for linkID, count := range clickCountsByLink {
		updateQuery := `UPDATE links SET clicks_count = clicks_count + $1 WHERE id = $2`
		if _, err := tx.Exec(ctx, updateQuery, count, linkID); err != nil {
			return fmt.Errorf("failed to update link click count for link %d: %w", linkID, err)
		}
	}

	return tx.Commit(ctx)
}
