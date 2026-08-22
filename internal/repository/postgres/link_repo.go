package postgres

import (
	"context"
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

// Create inserts a new short link into the database.
func (r *LinkRepository) Create(ctx context.Context, link *domain.Link) error {
	query := `
		INSERT INTO links (
			domain_id, short_code, original_url, title, is_active,
			is_password_protected, password_hash, expired_url,
			expires_at, created_at, updated_at
		)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW(), NOW())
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
		link.ExpiresAt,
	).Scan(&link.ID, &link.ClicksCount, &link.CreatedAt, &link.UpdatedAt)

	if err != nil {
		var pgErr *pgconn.PgError
		if errors.As(err, &pgErr) && pgErr.Code == "23505" { // Unique violation
			return domain.ErrSlugAlreadyExists
		}
		return fmt.Errorf("failed to insert link: %w", err)
	}

	return nil
}

// GetByCode fetches a short link by domain ID and short code.
func (r *LinkRepository) GetByCode(ctx context.Context, domainID *int64, shortCode string) (*domain.Link, error) {
	var query string
	var row pgx.Row

	if domainID != nil {
		query = `
			SELECT id, domain_id, short_code, original_url, title, is_active,
			       is_password_protected, password_hash, expired_url,
			       clicks_count, expires_at, created_at, updated_at
			FROM links
			WHERE domain_id = $1 AND short_code = $2
		`
		row = r.pool.QueryRow(ctx, query, *domainID, shortCode)
	} else {
		query = `
			SELECT id, domain_id, short_code, original_url, title, is_active,
			       is_password_protected, password_hash, expired_url,
			       clicks_count, expires_at, created_at, updated_at
			FROM links
			WHERE domain_id IS NULL AND short_code = $1
		`
		row = r.pool.QueryRow(ctx, query, shortCode)
	}

	var link domain.Link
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
		&link.ClicksCount,
		&link.ExpiresAt,
		&link.CreatedAt,
		&link.UpdatedAt,
	)

	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, domain.ErrLinkNotFound
		}
		return nil, fmt.Errorf("failed to query link by code: %w", err)
	}

	return &link, nil
}

// GetByID fetches a single link by primary key.
func (r *LinkRepository) GetByID(ctx context.Context, id int64) (*domain.Link, error) {
	query := `
		SELECT id, domain_id, short_code, original_url, title, is_active,
		       is_password_protected, password_hash, expired_url,
		       clicks_count, expires_at, created_at, updated_at
		FROM links
		WHERE id = $1
	`
	var link domain.Link
	err := r.pool.QueryRow(ctx, query, id).Scan(
		&link.ID,
		&link.DomainID,
		&link.ShortCode,
		&link.OriginalURL,
		&link.Title,
		&link.IsActive,
		&link.IsPasswordProtected,
		&link.PasswordHash,
		&link.ExpiredURL,
		&link.ClicksCount,
		&link.ExpiresAt,
		&link.CreatedAt,
		&link.UpdatedAt,
	)

	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, domain.ErrLinkNotFound
		}
		return nil, fmt.Errorf("failed to query link by id: %w", err)
	}

	return &link, nil
}

// List fetches links with pagination.
func (r *LinkRepository) List(ctx context.Context, domainID *int64, offset, limit int) ([]*domain.Link, int64, error) {
	var totalCount int64
	var countQuery string
	if domainID != nil {
		countQuery = `SELECT COUNT(*) FROM links WHERE domain_id = $1`
		_ = r.pool.QueryRow(ctx, countQuery, *domainID).Scan(&totalCount)
	} else {
		countQuery = `SELECT COUNT(*) FROM links`
		_ = r.pool.QueryRow(ctx, countQuery).Scan(&totalCount)
	}

	query := `
		SELECT id, domain_id, short_code, original_url, title, is_active,
		       is_password_protected, password_hash, expired_url,
		       clicks_count, expires_at, created_at, updated_at
		FROM links
		ORDER BY created_at DESC
		LIMIT $1 OFFSET $2
	`
	rows, err := r.pool.Query(ctx, query, limit, offset)
	if err != nil {
		return nil, 0, fmt.Errorf("failed to list links: %w", err)
	}
	defer rows.Close()

	links := make([]*domain.Link, 0)
	for rows.Next() {
		var link domain.Link
		if err := rows.Scan(
			&link.ID,
			&link.DomainID,
			&link.ShortCode,
			&link.OriginalURL,
			&link.Title,
			&link.IsActive,
			&link.IsPasswordProtected,
			&link.PasswordHash,
			&link.ExpiredURL,
			&link.ClicksCount,
			&link.ExpiresAt,
			&link.CreatedAt,
			&link.UpdatedAt,
		); err != nil {
			return nil, 0, err
		}
		links = append(links, &link)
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
		args = append(args, *req.OriginalURL)
		argIdx++
	}
	if req.Title != nil {
		updates = append(updates, fmt.Sprintf("title = $%d", argIdx))
		args = append(args, *req.Title)
		argIdx++
	}
	if req.IsActive != nil {
		updates = append(updates, fmt.Sprintf("is_active = $%d", argIdx))
		args = append(args, *req.IsActive)
		argIdx++
	}
	if req.ExpiredURL != nil {
		updates = append(updates, fmt.Sprintf("expired_url = $%d", argIdx))
		args = append(args, *req.ExpiredURL)
		argIdx++
	}
	if req.ExpiresAt != nil {
		updates = append(updates, fmt.Sprintf("expires_at = $%d", argIdx))
		args = append(args, *req.ExpiresAt)
		argIdx++
	}
	if passwordHash != nil {
		if *passwordHash == "" {
			updates = append(updates, fmt.Sprintf("password_hash = NULL, is_password_protected = FALSE"))
		} else {
			updates = append(updates, fmt.Sprintf("password_hash = $%d, is_password_protected = TRUE", argIdx))
			args = append(args, *passwordHash)
			argIdx++
		}
	}

	query := fmt.Sprintf(`
		UPDATE links
		SET %s
		WHERE id = $1
		RETURNING id, domain_id, short_code, original_url, title, is_active,
		          is_password_protected, password_hash, expired_url,
		          clicks_count, expires_at, created_at, updated_at
	`, strings.Join(updates, ", "))

	var link domain.Link
	err := r.pool.QueryRow(ctx, query, args...).Scan(
		&link.ID,
		&link.DomainID,
		&link.ShortCode,
		&link.OriginalURL,
		&link.Title,
		&link.IsActive,
		&link.IsPasswordProtected,
		&link.PasswordHash,
		&link.ExpiredURL,
		&link.ClicksCount,
		&link.ExpiresAt,
		&link.CreatedAt,
		&link.UpdatedAt,
	)

	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, domain.ErrLinkNotFound
		}
		return nil, fmt.Errorf("failed to update link: %w", err)
	}

	return &link, nil
}

// Delete removes a link by primary key.
func (r *LinkRepository) Delete(ctx context.Context, id int64) error {
	query := `DELETE FROM links WHERE id = $1`
	cmdTag, err := r.pool.Exec(ctx, query, id)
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
	query := `UPDATE links SET clicks_count = clicks_count + 1 WHERE id = $1`
	_, err := r.pool.Exec(ctx, query, id)
	return err
}
