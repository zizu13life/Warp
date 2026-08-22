package service

import (
	"context"
	"errors"
	"log"
	"time"

	"github.com/distributed-url-shortener/internal/domain"
	"github.com/distributed-url-shortener/internal/repository/postgres"
	"github.com/distributed-url-shortener/internal/repository/redis"
)

type RedirectService struct {
	linkRepo  *postgres.LinkRepository
	cacheRepo *redis.CacheRepository
}

func NewRedirectService(linkRepo *postgres.LinkRepository, cacheRepo *redis.CacheRepository) *RedirectService {
	return &RedirectService{
		linkRepo:  linkRepo,
		cacheRepo: cacheRepo,
	}
}

// ResolveRedirect executes the high-speed cache-first redirect resolution.
func (s *RedirectService) ResolveRedirect(ctx context.Context, domainID *int64, shortCode string) (*domain.Link, error) {
	// 1. Check Redis Cache First (Hot Path)
	if s.cacheRepo != nil {
		cached, err := s.cacheRepo.GetLink(ctx, domainID, shortCode)
		if err != nil {
			// Redis error / timeout: log warning and seamlessly degrade to DB fallback
			log.Printf("Redis cache read error for [%s]: %v (degrading to PostgreSQL fallback)", shortCode, err)
		} else if cached != nil {
			// Cache Hit
			if cached.IsNotFound {
				// Negative cache hit
				return nil, domain.ErrLinkNotFound
			}

			if !cached.IsActive {
				return nil, domain.ErrLinkInactive
			}

			if cached.ExpiresAt != nil && cached.ExpiresAt.Before(time.Now().UTC()) {
				if cached.ExpiredURL != nil && *cached.ExpiredURL != "" {
					return &domain.Link{
						ID:          cached.ID,
						DomainID:    cached.DomainID,
						ShortCode:   cached.ShortCode,
						OriginalURL: *cached.ExpiredURL,
						IsActive:    true,
					}, nil
				}
				return nil, domain.ErrLinkExpired
			}

			return &domain.Link{
				ID:                  cached.ID,
				DomainID:            cached.DomainID,
				ShortCode:           cached.ShortCode,
				OriginalURL:         cached.OriginalURL,
				IsActive:            cached.IsActive,
				IsPasswordProtected: cached.IsPasswordProtected,
				ExpiredURL:          cached.ExpiredURL,
				ExpiresAt:           cached.ExpiresAt,
			}, nil
		}
	}

	// 2. Cache Miss or Fallback -> Query PostgreSQL
	link, err := s.linkRepo.GetByCode(ctx, domainID, shortCode)
	if err != nil {
		if errors.Is(err, domain.ErrLinkNotFound) {
			// Asynchronously populate negative cache to protect DB against future 404 penetration
			if s.cacheRepo != nil {
				go func() {
					negCtx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
					defer cancel()
					_ = s.cacheRepo.SetNegativeCache(negCtx, domainID, shortCode)
				}()
			}
			return nil, domain.ErrLinkNotFound
		}
		return nil, err
	}

	// Validate link state
	if !link.IsActive {
		return nil, domain.ErrLinkInactive
	}

	if link.ExpiresAt != nil && link.ExpiresAt.Before(time.Now().UTC()) {
		if link.ExpiredURL != nil && *link.ExpiredURL != "" {
			return &domain.Link{
				ID:          link.ID,
				DomainID:    link.DomainID,
				ShortCode:   link.ShortCode,
				OriginalURL: *link.ExpiredURL,
				IsActive:    true,
			}, nil
		}
		return nil, domain.ErrLinkExpired
	}

	// 3. Asynchronously Populate Redis Cache for subsequent requests
	if s.cacheRepo != nil {
		linkToCache := *link
		go func() {
			setCtx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
			defer cancel()
			_ = s.cacheRepo.SetLink(setCtx, domainID, &linkToCache)
		}()
	}

	return link, nil
}
