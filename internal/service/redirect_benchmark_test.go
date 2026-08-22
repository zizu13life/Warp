package service_test

import (
	"context"
	"testing"
	"time"

	"github.com/alicebob/miniredis/v2"
	"github.com/distributed-url-shortener/internal/domain"
	redisrepo "github.com/distributed-url-shortener/internal/repository/redis"
	"github.com/distributed-url-shortener/internal/service"
	redisdriver "github.com/redis/go-redis/v9"
)

func BenchmarkRedirectService_CacheHit(b *testing.B) {
	mr, err := miniredis.Run()
	if err != nil {
		b.Fatalf("failed to start miniredis: %v", err)
	}
	defer mr.Close()

	rdb := redisdriver.NewClient(&redisdriver.Options{
		Addr: mr.Addr(),
	})
	defer rdb.Close()

	cacheRepo := redisrepo.NewCacheRepository(rdb, 24*time.Hour, 60*time.Second)
	svc := service.NewRedirectService(nil, cacheRepo)

	ctx := context.Background()
	shortCode := "benchHit"
	originalURL := "https://example.com/target-benchmark-url"

	// Pre-populate cache
	link := &domain.Link{
		ID:          12345,
		ShortCode:   shortCode,
		OriginalURL: originalURL,
		IsActive:    true,
	}
	if err := cacheRepo.SetLink(ctx, nil, link); err != nil {
		b.Fatalf("failed to seed cache: %v", err)
	}

	b.ResetTimer()
	b.ReportAllocs()

	for i := 0; i < b.N; i++ {
		res, err := svc.ResolveRedirect(ctx, nil, shortCode)
		if err != nil {
			b.Fatalf("unexpected error: %v", err)
		}
		if res.OriginalURL != originalURL {
			b.Fatalf("got %s, want %s", res.OriginalURL, originalURL)
		}
	}
}
