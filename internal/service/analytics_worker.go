package service

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"log"
	"sync"
	"time"

	"github.com/distributed-url-shortener/internal/domain"
	"github.com/distributed-url-shortener/internal/platform/geoip"
	"github.com/distributed-url-shortener/internal/platform/uaparser"
	"github.com/distributed-url-shortener/internal/repository/postgres"
	"github.com/redis/go-redis/v9"
)

type AnalyticsWorker struct {
	clickRepo     *postgres.ClickRepository
	redisClient   *redis.Client
	geoResolver   geoip.Resolver
	eventChan     chan domain.ClickEvent
	batchSize     int
	flushInterval time.Duration
	workerCount   int
	wg            sync.WaitGroup
	ctx           context.Context
	cancel        context.CancelFunc
}

func NewAnalyticsWorker(
	clickRepo *postgres.ClickRepository,
	redisClient *redis.Client,
	geoResolver geoip.Resolver,
	bufferSize, batchSize int,
	flushInterval time.Duration,
	workerCount int,
) *AnalyticsWorker {
	if bufferSize <= 0 {
		bufferSize = 10000
	}
	if batchSize <= 0 {
		batchSize = 100
	}
	if flushInterval <= 0 {
		flushInterval = 2 * time.Second
	}
	if workerCount <= 0 {
		workerCount = 2
	}
	if geoResolver == nil {
		geoResolver = geoip.NewDefaultResolver()
	}

	return &AnalyticsWorker{
		clickRepo:     clickRepo,
		redisClient:   redisClient,
		geoResolver:   geoResolver,
		eventChan:     make(chan domain.ClickEvent, bufferSize),
		batchSize:     batchSize,
		flushInterval: flushInterval,
		workerCount:   workerCount,
	}
}

// Start launches the background worker goroutines.
func (w *AnalyticsWorker) Start(parentCtx context.Context) {
	w.ctx, w.cancel = context.WithCancel(parentCtx)

	for i := 0; i < w.workerCount; i++ {
		w.wg.Add(1)
		go w.workerLoop(i)
	}

	log.Printf("Analytics worker pool started with %d workers (batch size: %d, flush interval: %v)",
		w.workerCount, w.batchSize, w.flushInterval)
}

// Enqueue adds a click event to the worker channel without ever blocking the HTTP redirect path.
func (w *AnalyticsWorker) Enqueue(event domain.ClickEvent) {
	select {
	case w.eventChan <- event:
		// Successfully queued with 0ms delay
	default:
		// Buffer is full during massive traffic spike: drop event to protect redirect latency budget
		log.Printf("Warning: Analytics event queue full, dropping click event for link %d", event.LinkID)
	}
}

// workerLoop consumes events, transforms them, and flushes batches to PostgreSQL.
func (w *AnalyticsWorker) workerLoop(workerID int) {
	defer w.wg.Done()

	batch := make([]*domain.ClickRecord, 0, w.batchSize)
	ticker := time.NewTicker(w.flushInterval)
	defer ticker.Stop()

	for {
		select {
		case <-w.ctx.Done():
			// Drain remaining events in channel before exit
			for len(w.eventChan) > 0 {
				event := <-w.eventChan
				record := w.processEvent(event)
				batch = append(batch, record)
			}
			w.flushBatch(batch)
			return

		case event := <-w.eventChan:
			record := w.processEvent(event)
			batch = append(batch, record)

			if len(batch) >= w.batchSize {
				w.flushBatch(batch)
				batch = make([]*domain.ClickRecord, 0, w.batchSize)
			}

		case <-ticker.C:
			if len(batch) > 0 {
				w.flushBatch(batch)
				batch = make([]*domain.ClickRecord, 0, w.batchSize)
			}
		}
	}
}

// processEvent enriches raw request metadata into an analytical click record.
func (w *AnalyticsWorker) processEvent(event domain.ClickEvent) *domain.ClickRecord {
	ua := uaparser.ParseUserAgent(event.UserAgent)
	loc := w.geoResolver.Lookup(event.IP)

	referrer := event.Referrer
	if referrer == "" {
		referrer = "Direct"
	}

	// Compute daily unique visitor indicator via HMAC
	isUnique := w.isUniqueVisitor(event.LinkID, event.IP, event.UserAgent, event.ClickedAt)

	return &domain.ClickRecord{
		LinkID:      event.LinkID,
		ClickedAt:   event.ClickedAt,
		Referrer:    referrer,
		Country:     loc.Country,
		City:        loc.City,
		Browser:     ua.Browser,
		OS:          ua.OS,
		DeviceType:  ua.DeviceType,
		UTMSource:   event.UTMSource,
		UTMMedium:   event.UTMMedium,
		UTMCampaign: event.UTMCampaign,
		UTMTerm:     event.UTMTerm,
		UTMContent:  event.UTMContent,
		IsUnique:    isUnique,
	}
}

// isUniqueVisitor checks Redis daily hyperloglog / set or falls back to true.
func (w *AnalyticsWorker) isUniqueVisitor(linkID int64, ip, ua string, clickedAt time.Time) bool {
	if w.redisClient == nil {
		return true
	}

	dateKey := clickedAt.Format("2006-01-02")
	visitorKey := fmt.Sprintf("uv:%d:%s", linkID, dateKey)

	// Create daily hash without storing raw IP (privacy-preserving)
	h := hmac.New(sha256.New, []byte("daily-visitor-salt"))
	h.Write([]byte(fmt.Sprintf("%s:%s", ip, ua)))
	fingerprint := hex.EncodeToString(h.Sum(nil))[:16]

	ctx, cancel := context.WithTimeout(context.Background(), 50*time.Millisecond)
	defer cancel()

	added, err := w.redisClient.SAdd(ctx, visitorKey, fingerprint).Result()
	if err != nil {
		return true // Fallback
	}

	// Set 48h TTL on key
	if added > 0 {
		_ = w.redisClient.Expire(ctx, visitorKey, 48*time.Hour)
	}

	return added > 0
}

// flushBatch writes the accumulated batch of records to the database.
func (w *AnalyticsWorker) flushBatch(batch []*domain.ClickRecord) {
	if len(batch) == 0 || w.clickRepo == nil {
		return
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	if err := w.clickRepo.BatchInsert(ctx, batch); err != nil {
		log.Printf("Error flushing analytics click batch (%d records): %v", len(batch), err)
	}
}

// Stop gracefully signals workers to drain and flush.
func (w *AnalyticsWorker) Stop() {
	if w.cancel != nil {
		w.cancel()
	}
	w.wg.Wait()
	log.Println("Analytics worker pool stopped cleanly.")
}
