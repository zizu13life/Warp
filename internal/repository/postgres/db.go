package postgres

import (
	"context"
	"fmt"
	"log"
	"net"
	"net/url"
	"time"

	"github.com/distributed-url-shortener/internal/config"
	"github.com/jackc/pgx/v5/pgxpool"
)

// NewPool initializes and returns a pgx connection pool.
func NewPool(ctx context.Context, cfg *config.DBConfig) (*pgxpool.Pool, error) {
	dsn := url.URL{
		Scheme:   "postgres",
		User:     url.UserPassword(cfg.User, cfg.Password),
		Host:     net.JoinHostPort(cfg.Host, cfg.Port),
		Path:     "/" + cfg.Name,
		RawQuery: url.Values{"sslmode": {cfg.SSLMode}}.Encode(),
	}

	poolConfig, err := pgxpool.ParseConfig(dsn.String())
	if err != nil {
		return nil, fmt.Errorf("failed to parse postgres config: %w", err)
	}

	poolConfig.MaxConns = int32(cfg.MaxOpenConns)
	poolConfig.MinConns = int32(cfg.MaxIdleConns)
	poolConfig.MaxConnLifetime = cfg.ConnMaxLifetime

	pool, err := pgxpool.NewWithConfig(ctx, poolConfig)
	if err != nil {
		return nil, fmt.Errorf("failed to create pgxpool: %w", err)
	}

	// Verify connectivity
	pingCtx, cancel := context.WithTimeout(ctx, 3*time.Second)
	defer cancel()

	if err := pool.Ping(pingCtx); err != nil {
		log.Printf("PostgreSQL ping failed (server will operate in fallback/offline mode if DB is unreachable): %v", err)
		return pool, nil
	}

	log.Printf("Connected to PostgreSQL successfully at %s:%s/%s", cfg.Host, cfg.Port, cfg.Name)
	return pool, nil
}
