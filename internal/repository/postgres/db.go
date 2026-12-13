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
	params := url.Values{"sslmode": {cfg.SSLMode}}
	if cfg.SSLRootCert != "" {
		params.Set("sslrootcert", cfg.SSLRootCert)
	}
	dsn := url.URL{
		Scheme:   "postgres",
		User:     url.UserPassword(cfg.User, cfg.Password),
		Host:     net.JoinHostPort(cfg.Host, cfg.Port),
		Path:     "/" + cfg.Name,
		RawQuery: params.Encode(),
	}

	poolConfig, err := pgxpool.ParseConfig(dsn.String())
	if err != nil {
		return nil, fmt.Errorf("failed to parse postgres config: %w", err)
	}
	if cfg.DialAddress != "" {
		host, port, err := net.SplitHostPort(cfg.DialAddress)
		if ip := net.ParseIP(host); err != nil || port == "" || ip == nil || !ip.IsLoopback() || cfg.SSLMode != "verify-full" {
			return nil, fmt.Errorf("DB_DIAL_ADDRESS requires a loopback IP and port with DB_SSLMODE=verify-full")
		}
		// Keep pgx's TLS server name from DB_HOST and dial the private tunnel.
		poolConfig.ConnConfig.LookupFunc = func(context.Context, string) ([]string, error) {
			return []string{host}, nil
		}
		poolConfig.ConnConfig.DialFunc = func(ctx context.Context, network, _ string) (net.Conn, error) {
			return (&net.Dialer{}).DialContext(ctx, network, cfg.DialAddress)
		}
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
