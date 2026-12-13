package migrations

import (
	"context"
	"embed"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

//go:embed *.up.sql
var scripts embed.FS

// Apply runs the embedded migrations against the application database.
func Apply(ctx context.Context, pool *pgxpool.Pool) error {
	for {
		ping, cancel := context.WithTimeout(ctx, 3*time.Second)
		err := pool.Ping(ping)
		cancel()
		if err == nil {
			break
		}
		timer := time.NewTimer(time.Second)
		select {
		case <-ctx.Done():
			timer.Stop()
			return fmt.Errorf("wait for PostgreSQL: %w", ctx.Err())
		case <-timer.C:
		}
	}
	files, err := scripts.ReadDir(".")
	if err != nil {
		return err
	}
	tx, err := pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	if _, err := tx.Exec(ctx, "SELECT pg_advisory_xact_lock(485010671)"); err != nil {
		return err
	}
	if _, err := tx.Exec(ctx, "ALTER TABLE IF EXISTS warp_schema_migrations RENAME TO ffastlink_schema_migrations"); err != nil {
		return fmt.Errorf("rename migration ledger: %w", err)
	}
	if _, err := tx.Exec(ctx, "CREATE TABLE IF NOT EXISTS ffastlink_schema_migrations (name text PRIMARY KEY)"); err != nil {
		return err
	}
	for _, file := range files {
		var applied bool
		if err := tx.QueryRow(ctx, "SELECT EXISTS (SELECT 1 FROM ffastlink_schema_migrations WHERE name = $1)", file.Name()).Scan(&applied); err != nil {
			return err
		}
		if applied {
			continue
		}
		body, err := scripts.ReadFile(file.Name())
		if err != nil {
			return err
		}
		if _, err := tx.Exec(ctx, string(body)); err != nil {
			return fmt.Errorf("apply %s: %w", file.Name(), err)
		}
		if _, err := tx.Exec(ctx, "INSERT INTO ffastlink_schema_migrations (name) VALUES ($1)", file.Name()); err != nil {
			return err
		}
	}
	return tx.Commit(ctx)
}
