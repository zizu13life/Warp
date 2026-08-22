package postgres

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"strings"

	"github.com/distributed-url-shortener/internal/domain"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
)

type LinkRepository struct {
	pool *pgxpool.Pool
}

func NewLinkRepository(pool *pgxpool.Pool) *LinkRepository {
	return &LinkRepository{pool: pool}
}

// marshalRules encodes targeting rules to JSON for storage.
func marshalRules(rules []domain.TargetingRule) []byte {
	if len(rules) == 0 {
		return []byte("[]")
	}
	b, _ := json.Marshal(rules)
	return b
}

// scanRules decodes JSON rules from the DB.
func scanRules(data []byte) []domain.TargetingRule {
	if len(data) == 0 {
		return nil
	}
	var rules []domain.TargetingRule
	_ = json.Unmarshal(data, &rules)
	return rules
}

const selectCols = `
	id, domain_id, short_code, original_url, title, is_active,
	is_password_protected, password_hash, expired_url,
	targeting_rules, og_title, og_description, og_image,
	clicks_count, expires_at, created_at, updated_at
`

// scanLink scans a full link row including targeting_rules and OG metadata.
func scanLink(row pgx.Row) (*domain.Link, error) {
	var link domain.Link
	var rulesJSON []byte
	err := row.Scan(
		&link.ID,
		&link.DomainID,
		&link.ShortCode,
		&link.OriginalURL,
		&link.Title,
		&link.IsActive,
		&link.IsPasswordProtected,
		&link.PasswordHash,
		&link.ExpiredURL,
		&rulesJSON,
		&link.OGTitle,
		&link.OGDescription,
		&link.OGImage,
		&link.ClicksCount,
		&link.ExpiresAt,
		&link.CreatedAt,
		&link.UpdatedAt,
	)
	if err != nil {
		return nil, err
	}
	link.TargetingRules = scanRules(rulesJSON)
	return &link, nil
}

// Create inserts a new short link into the database.
func (r *LinkRepository) Create(ctx context.Context, link *domain.Link) error {
	query := `
		INSERT INTO links (
			domain_id, short_code, original_url, title, is_active,
			is_password_protected, password_hash, expired_url,
			targeting_rules, og_title, og_description, og_image,
			expires_at, created_at, updated_at
		)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, NOW(), NOW())
		RETURNING id, clicks_count, created_at, updated_at
	`

	err := r.pool.QueryRow(
		ctx,
		query,
		link.DomainID,
		link.ShortCode,
		link.OriginalURL,
		link.Title,
		link.IsActive,
		link.IsPasswordProtected,
		link.PasswordHash,
		link.ExpiredURL,
		marshalRules(link.TargetingRules),
		link.OGTitle,
		link.OGDescription,
		link.OGImage,
		link.ExpiresAt,
	).Scan(&link.ID, &link.ClicksCount, &link.CreatedAt, &link.UpdatedAt)

	if err != nil {
		var pgErr *pgconn.PgError
		if errors.As(err, &pgErr) && pgErr.Code == "23505" {
			return domain.ErrSlugAlreadyExists
		}
		return fmt.Errorf("failed to insert link: %w", err)
	}

	return nil
}

// GetByCode fetches a short link by domain ID and short code.
func (r *LinkRepository) GetByCode(ctx context.Context, domainID *int64, shortCode string) (*domain.Link, error) {
	var row pgx.Row
	if domainID != nil {
		row = r.pool.QueryRow(ctx,
			`SELECT `+selectCols+` FROM links WHERE domain_id = $1 AND short_code = $2`,
			*domainID, shortCode)
	} else {
		row = r.pool.QueryRow(ctx,
			`SELECT `+selectCols+` FROM links WHERE domain_id IS NULL AND short_code = $1`,
			shortCode)
	}

	link, err := scanLink(row)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, domain.ErrLinkNotFound
		}
		return nil, fmt.Errorf("failed to query link by code: %w", err)
	}
	return link, nil
}

// GetByID fetches a single link by primary key.
func (r *LinkRepository) GetByID(ctx context.Context, id int64) (*domain.Link, error) {
	row := r.pool.QueryRow(ctx, `SELECT `+selectCols+` FROM links WHERE id = $1`, id)
	link, err := scanLink(row)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, domain.ErrLinkNotFound
		}
		return nil, fmt.Errorf("failed to query link by id: %w", err)
	}
	return link, nil
}

// List fetches links with pagination.
func (r *LinkRepository) List(ctx context.Context, domainID *int64, offset, limit int) ([]*domain.Link, int64, error) {
	var totalCount int64
	if domainID != nil {
		_ = r.pool.QueryRow(ctx, `SELECT COUNT(*) FROM links WHERE domain_id = $1`, *domainID).Scan(&totalCount)
	} else {
		_ = r.pool.QueryRow(ctx, `SELECT COUNT(*) FROM links`).Scan(&totalCount)
	}

	rows, err := r.pool.Query(ctx,
		`SELECT `+selectCols+` FROM links ORDER BY created_at DESC LIMIT $1 OFFSET $2`,
		limit, offset)
	if err != nil {
		return nil, 0, fmt.Errorf("failed to list links: %w", err)
	}
	defer rows.Close()

	links := make([]*domain.Link, 0)
	for rows.Next() {
		link, err := scanLink(rows)
		if err != nil {
			return nil, 0, err
		}
		links = append(links, link)
	}

	return links, totalCount, nil
}

// Update modifies an existing link.
func (r *LinkRepository) Update(ctx context.Context, id int64, req *domain.UpdateLinkRequest, passwordHash *string) (*domain.Link, error) {
	updates := []string{"updated_at = NOW()"}
	args := []interface{}{id}
	argIdx := 2

	if req.OriginalURL != nil {
		updates = append(updates, fmt.Sprintf("original_url = $%d", argIdx))
		args = append(args, *req.OriginalURL); argIdx++
	}
	if req.Title != nil {
		updates = append(updates, fmt.Sprintf("title = $%d", argIdx))
		args = append(args, *req.Title); argIdx++
	}
	if req.IsActive != nil {
		updates = append(updates, fmt.Sprintf("is_active = $%d", argIdx))
		args = append(args, *req.IsActive); argIdx++
	}
	if req.ExpiredURL != nil {
		updates = append(updates, fmt.Sprintf("expired_url = $%d", argIdx))
		args = append(args, *req.ExpiredURL); argIdx++
	}
	if req.ExpiresAt != nil {
		updates = append(updates, fmt.Sprintf("expires_at = $%d", argIdx))
		args = append(args, *req.ExpiresAt); argIdx++
	}
	if req.TargetingRules != nil {
		updates = append(updates, fmt.Sprintf("targeting_rules = $%d", argIdx))
		args = append(args, marshalRules(req.TargetingRules)); argIdx++
	}
	if req.OGTitle != nil {
		updates = append(updates, fmt.Sprintf("og_title = $%d", argIdx))
		args = append(args, *req.OGTitle); argIdx++
	}
	if req.OGDescription != nil {
		updates = append(updates, fmt.Sprintf("og_description = $%d", argIdx))
		args = append(args, *req.OGDescription); argIdx++
	}
	if req.OGImage != nil {
		updates = append(updates, fmt.Sprintf("og_image = $%d", argIdx))
		args = append(args, *req.OGImage); argIdx++
	}
	if passwordHash != nil {
		if *passwordHash == "" {
			updates = append(updates, "password_hash = NULL, is_password_protected = FALSE")
		} else {
			updates = append(updates, fmt.Sprintf("password_hash = $%d, is_password_protected = TRUE", argIdx))
			args = append(args, *passwordHash); argIdx++
		}
	}

	query := fmt.Sprintf(`
		UPDATE links SET %s WHERE id = $1
		RETURNING `+selectCols,
		strings.Join(updates, ", "))

	link, err := scanLink(r.pool.QueryRow(ctx, query, args...))
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, domain.ErrLinkNotFound
		}
		return nil, fmt.Errorf("failed to update link: %w", err)
	}
	return link, nil
}

// Delete removes a link by primary key.
func (r *LinkRepository) Delete(ctx context.Context, id int64) error {
	cmdTag, err := r.pool.Exec(ctx, `DELETE FROM links WHERE id = $1`, id)
	if err != nil {
		return fmt.Errorf("failed to delete link: %w", err)
	}
	if cmdTag.RowsAffected() == 0 {
		return domain.ErrLinkNotFound
	}
	return nil
}

// IncrementClicks increments the total click counter for a link.
func (r *LinkRepository) IncrementClicks(ctx context.Context, id int64) error {
	_, err := r.pool.Exec(ctx, `UPDATE links SET clicks_count = clicks_count + 1 WHERE id = $1`, id)
	return err
}
