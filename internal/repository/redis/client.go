package redis

import (
	"context"
	"fmt"
	"log"
	"time"

	"github.com/distributed-url-shortener/internal/config"
	"github.com/redis/go-redis/v9"
)

// NewClient initializes a Redis client connection.
func NewClient(ctx context.Context, cfg *config.RedisConfig) *redis.Client {
	rdb := redis.NewClient(&redis.Options{
		Addr:         fmt.Sprintf("%s:%s", cfg.Host, cfg.Port),
		Password:     cfg.Password,
		DB:           cfg.DB,
		DialTimeout:  3 * time.Second,
		ReadTimeout:  100 * time.Millisecond,
		WriteTimeout: 100 * time.Millisecond,
		PoolSize:     50,
		MinIdleConns: 10,
	})

	pingCtx, cancel := context.WithTimeout(ctx, 2*time.Second)
	defer cancel()

	if err := rdb.Ping(pingCtx).Err(); err != nil {
		log.Printf("Warning: Redis connection ping failed at %s:%s (operating in DB fallback mode): %v", cfg.Host, cfg.Port, err)
	} else {
		log.Printf("Connected to Redis successfully at %s:%s (DB: %d)", cfg.Host, cfg.Port, cfg.DB)
	}

	return rdb
}
