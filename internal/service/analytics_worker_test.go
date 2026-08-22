package service

import (
	"context"
	"testing"
	"time"

	"github.com/distributed-url-shortener/internal/domain"
	"github.com/distributed-url-shortener/internal/platform/geoip"
)

func TestAnalyticsWorker_NonBlockingEnqueue(t *testing.T) {
	// Create worker with tiny buffer size to test non-blocking drop behavior under extreme load
	worker := NewAnalyticsWorker(
		nil,
		nil,
		geoip.NewDefaultResolver(),
		5,               // buffer size 5
		10,              // batch size
		100*time.Millisecond,
		1,
	)

	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	worker.Start(ctx)
	defer worker.Stop()

	// Rapidly enqueue 20 events into buffer of size 5 without any blocking or deadlock
	for i := 0; i < 20; i++ {
		worker.Enqueue(domain.ClickEvent{
			LinkID:    int64(i + 1),
			ClickedAt: time.Now().UTC(),
			IP:        "127.0.0.1",
			UserAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
			Referrer:  "https://google.com",
		})
	}
}
