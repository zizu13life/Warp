package postgres

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/distributed-url-shortener/internal/domain"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
)

type DomainRepository struct {
	pool *pgxpool.Pool
}

func NewDomainRepository(pool *pgxpool.Pool) *DomainRepository {
	return &DomainRepository{pool: pool}
}

// Create inserts a new custom domain.
func (r *DomainRepository) Create(ctx context.Context, d *domain.CustomDomain) error {
	query := `
		INSERT INTO custom_domains (domain, verification_token, is_verified, created_at, updated_at)
		VALUES ($1, $2, FALSE, NOW(), NOW())
		RETURNING id, created_at, updated_at
	`
	err := r.pool.QueryRow(ctx, query, d.Domain, d.VerificationToken).
		Scan(&d.ID, &d.CreatedAt, &d.UpdatedAt)
	if err != nil {
		var pgErr *pgconn.PgError
		if errors.As(err, &pgErr) && pgErr.Code == "23505" {
			return domain.ErrDomainAlreadyExists
		}
		return fmt.Errorf("domain: create failed: %w", err)
	}
	return nil
}

// GetByDomain looks up a domain by its hostname string.
func (r *DomainRepository) GetByDomain(ctx context.Context, domainName string) (*domain.CustomDomain, error) {
	query := `
		SELECT id, domain, verification_token, is_verified, verified_at, created_at, updated_at
		FROM custom_domains WHERE domain = $1
	`
	var d domain.CustomDomain
	err := r.pool.QueryRow(ctx, query, domainName).Scan(
		&d.ID, &d.Domain, &d.VerificationToken, &d.IsVerified, &d.VerifiedAt, &d.CreatedAt, &d.UpdatedAt,
	)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, domain.ErrDomainNotFound
		}
		return nil, fmt.Errorf("domain: lookup failed: %w", err)
	}
	return &d, nil
}

// GetByID looks up a domain by primary key.
func (r *DomainRepository) GetByID(ctx context.Context, id int64) (*domain.CustomDomain, error) {
	query := `
		SELECT id, domain, verification_token, is_verified, verified_at, created_at, updated_at
		FROM custom_domains WHERE id = $1
	`
	var d domain.CustomDomain
	err := r.pool.QueryRow(ctx, query, id).Scan(
		&d.ID, &d.Domain, &d.VerificationToken, &d.IsVerified, &d.VerifiedAt, &d.CreatedAt, &d.UpdatedAt,
	)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, domain.ErrDomainNotFound
		}
		return nil, fmt.Errorf("domain: get by id failed: %w", err)
	}
	return &d, nil
}

// List returns all registered custom domains.
func (r *DomainRepository) List(ctx context.Context) ([]*domain.CustomDomain, error) {
	query := `
		SELECT id, domain, verification_token, is_verified, verified_at, created_at, updated_at
		FROM custom_domains ORDER BY created_at DESC
	`
	rows, err := r.pool.Query(ctx, query)
	if err != nil {
		return nil, fmt.Errorf("domain: list failed: %w", err)
	}
	defer rows.Close()

	domains := make([]*domain.CustomDomain, 0)
	for rows.Next() {
		var d domain.CustomDomain
		if err := rows.Scan(&d.ID, &d.Domain, &d.VerificationToken, &d.IsVerified, &d.VerifiedAt, &d.CreatedAt, &d.UpdatedAt); err != nil {
			return nil, err
		}
		domains = append(domains, &d)
	}
	return domains, nil
}

// MarkVerified marks a domain as verified.
func (r *DomainRepository) MarkVerified(ctx context.Context, id int64) error {
	now := time.Now().UTC()
	query := `UPDATE custom_domains SET is_verified = TRUE, verified_at = $1, updated_at = $1 WHERE id = $2`
	_, err := r.pool.Exec(ctx, query, now, id)
	return err
}

// Delete removes a custom domain.
func (r *DomainRepository) Delete(ctx context.Context, id int64) error {
	query := `DELETE FROM custom_domains WHERE id = $1`
	ct, err := r.pool.Exec(ctx, query, id)
	if err != nil {
		return fmt.Errorf("domain: delete failed: %w", err)
	}
	if ct.RowsAffected() == 0 {
		return domain.ErrDomainNotFound
	}
	return nil
}
