package redis

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"hash/fnv"
	"sync"
	"time"

	"github.com/distributed-url-shortener/internal/domain"
	"github.com/redis/go-redis/v9"
)

type CachedLink struct {
	ID                  int64                  `json:"id"`
	DomainID            *int64                 `json:"domain_id,omitempty"`
	ShortCode           string                 `json:"short_code"`
	OriginalURL         string                 `json:"original_url"`
	IsActive            bool                   `json:"is_active"`
	IsPasswordProtected bool                   `json:"is_password_protected,omitempty"`
	ExpiredURL          *string                `json:"expired_url,omitempty"`
	TargetingRules      []domain.TargetingRule `json:"targeting_rules,omitempty"`
	OGTitle             *string                `json:"og_title,omitempty"`
	OGDescription       *string                `json:"og_description,omitempty"`
	OGImage             *string                `json:"og_image,omitempty"`
	ExpiresAt           *time.Time             `json:"expires_at,omitempty"`
	IsNotFound          bool                   `json:"is_not_found,omitempty"` // Negative cache indicator
}

type CacheRepository struct {
	client      *redis.Client
	defaultTTL  time.Duration
	negCacheTTL time.Duration
	fills       [256]sync.Mutex
}

func NewCacheRepository(client *redis.Client, defaultTTL, negCacheTTL time.Duration) *CacheRepository {
	return &CacheRepository{
		client:      client,
		defaultTTL:  defaultTTL,
		negCacheTTL: negCacheTTL,
	}
}

// buildKey builds a namespaced Redis key for domain + short_code.
func (r *CacheRepository) buildKey(domainID *int64, shortCode string) string {
	if domainID != nil {
		return fmt.Sprintf("link:dom_%d:%s", *domainID, shortCode)
	}
	return fmt.Sprintf("link:default:%s", shortCode)
}

// GetLink retrieves a cached link from Redis.
func (r *CacheRepository) GetLink(ctx context.Context, domainID *int64, shortCode string) (*CachedLink, error) {
	if r.client == nil {
		return nil, errors.New("redis client unavailable")
	}

	key := r.buildKey(domainID, shortCode)
	val, err := r.client.Get(ctx, key).Result()
	if err != nil {
		if errors.Is(err, redis.Nil) {
			return nil, nil // Cache miss
		}
		return nil, err // Redis error / timeout
	}

	var cached CachedLink
	if err := json.Unmarshal([]byte(val), &cached); err != nil {
		return nil, err
	}

	return &cached, nil
}

// SetLink caches an active link in Redis with TTL, including targeting rules and OG meta.
func (r *CacheRepository) SetLink(ctx context.Context, domainID *int64, link *domain.Link) error {
	if r.client == nil {
		return nil
	}

	cached := CachedLink{
		ID:                  link.ID,
		DomainID:            link.DomainID,
		ShortCode:           link.ShortCode,
		OriginalURL:         link.OriginalURL,
		IsActive:            link.IsActive,
		IsPasswordProtected: link.IsPasswordProtected,
		ExpiredURL:          link.ExpiredURL,
		TargetingRules:      link.TargetingRules,
		OGTitle:             link.OGTitle,
		OGDescription:       link.OGDescription,
		OGImage:             link.OGImage,
		ExpiresAt:           link.ExpiresAt,
		IsNotFound:          false,
	}

	data, err := json.Marshal(cached)
	if err != nil {
		return err
	}

	ttl := r.defaultTTL
	if link.ExpiresAt != nil {
		remaining := time.Until(*link.ExpiresAt)
		if remaining <= 0 && (link.ExpiredURL == nil || *link.ExpiredURL == "") {
			return nil
		}
		if remaining > 0 && remaining < ttl {
			ttl = remaining
		}
	}

	key := r.buildKey(domainID, link.ShortCode)
	return r.client.Set(ctx, key, string(data), ttl).Err()
}

// SetNegativeCache stores a negative cache marker to prevent PostgreSQL cache penetration.
func (r *CacheRepository) SetNegativeCache(ctx context.Context, domainID *int64, shortCode string) error {
	if r.client == nil {
		return nil
	}

	cached := CachedLink{
		ShortCode:  shortCode,
		IsNotFound: true,
	}

	data, err := json.Marshal(cached)
	if err != nil {
		return err
	}

	key := r.buildKey(domainID, shortCode)
	return r.client.Set(ctx, key, string(data), r.negCacheTTL).Err()
}

// LockFill orders cache fills with invalidation inside the application replica.
func (r *CacheRepository) LockFill(domainID *int64, code string) func() {
	hash := fnv.New32a()
	_, _ = hash.Write([]byte(r.buildKey(domainID, code)))
	lock := &r.fills[hash.Sum32()%uint32(len(r.fills))]
	lock.Lock()
	return lock.Unlock
}

// InvalidateLink purges the link's cache entry when updated or deleted.
func (r *CacheRepository) InvalidateLink(ctx context.Context, domainID *int64, shortCode string) error {
	if r.client == nil {
		return nil
	}

	unlock := r.LockFill(domainID, shortCode)
	defer unlock()
	key := r.buildKey(domainID, shortCode)
	return r.client.Del(ctx, key).Err()
}
