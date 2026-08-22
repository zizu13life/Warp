package service

import (
	"context"
	"testing"
	"time"

	"github.com/distributed-url-shortener/internal/domain"
	"github.com/distributed-url-shortener/internal/repository/redis"
)

func TestRedirectService_RedisDegradation(t *testing.T) {
	// Initialize cache repo with a nil redis client (simulating Redis down / offline)
	cacheRepo := redis.NewCacheRepository(nil, 24*time.Hour, 60*time.Second)

	// Ensure CacheRepository methods do not panic on nil/offline Redis
	ctx := context.Background()
	_, err := cacheRepo.GetLink(ctx, nil, "nonexistent")
	if err == nil {
		t.Error("Expected error when Redis client is nil, got nil")
	}

	err = cacheRepo.SetLink(ctx, nil, &domain.Link{ShortCode: "test", OriginalURL: "https://example.com"})
	if err != nil {
		t.Errorf("Expected SetLink to gracefully handle nil client, got %v", err)
	}

	err = cacheRepo.SetNegativeCache(ctx, nil, "test")
	if err != nil {
		t.Errorf("Expected SetNegativeCache to gracefully handle nil client, got %v", err)
	}

	err = cacheRepo.InvalidateLink(ctx, nil, "test")
	if err != nil {
		t.Errorf("Expected InvalidateLink to gracefully handle nil client, got %v", err)
	}
}
