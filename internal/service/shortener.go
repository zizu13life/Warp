package service

import (
	"context"
	"errors"
	"fmt"
	"net"
	"net/url"
	"regexp"
	"strings"
	"time"

	"github.com/distributed-url-shortener/internal/domain"
	"github.com/distributed-url-shortener/internal/repository/postgres"
	"github.com/distributed-url-shortener/internal/repository/redis"
	"github.com/distributed-url-shortener/pkg/base62"
	"golang.org/x/crypto/bcrypt"
)

var (
	validSlugRegex = regexp.MustCompile(`^[a-zA-Z0-9_-]{2,64}$`)
)

type ShortenerService struct {
	repo      *postgres.LinkRepository
	cacheRepo *redis.CacheRepository
	baseURL   string
}

func NewShortenerService(repo *postgres.LinkRepository, cacheRepo *redis.CacheRepository, baseURL string) *ShortenerService {
	return &ShortenerService{
		repo:      repo,
		cacheRepo: cacheRepo,
		baseURL:   strings.TrimRight(baseURL, "/"),
	}
}

// ValidateDestinationURL checks whether the URL has a valid scheme and is not a private IP / loopback.
func (s *ShortenerService) ValidateDestinationURL(rawURL string) error {
	if len(rawURL) < 3 || len(rawURL) > 4096 {
		return errors.New("URL length must be between 3 and 4096 characters")
	}

	parsed, err := url.ParseRequestURI(rawURL)
	if err != nil {
		return domain.ErrInvalidURL
	}

	scheme := strings.ToLower(parsed.Scheme)
	if scheme != "http" && scheme != "https" {
		return fmt.Errorf("%w: only http and https protocols are permitted", domain.ErrInvalidURL)
	}

	host := parsed.Hostname()
	if host == "" {
		return domain.ErrInvalidURL
	}

	if host == "localhost" || strings.HasSuffix(host, ".local") || strings.HasSuffix(host, ".internal") {
		return fmt.Errorf("%w: internal hosts are forbidden", domain.ErrInvalidURL)
	}

	ip := net.ParseIP(host)
	if ip != nil {
		if ip.IsLoopback() || ip.IsPrivate() || ip.IsLinkLocalUnicast() || ip.IsUnspecified() {
			return fmt.Errorf("%w: private IP destinations are forbidden", domain.ErrInvalidURL)
		}
	}

	return nil
}

// HashPassword creates a secure bcrypt hash of the link password.
func (s *ShortenerService) HashPassword(password string) (string, error) {
	bytes, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
	if err != nil {
		return "", fmt.Errorf("failed to hash password: %w", err)
	}
	return string(bytes), nil
}

// VerifyPassword checks plaintext password against stored bcrypt hash.
func (s *ShortenerService) VerifyPassword(hash string, password string) bool {
	err := bcrypt.CompareHashAndPassword([]byte(hash), []byte(password))
	return err == nil
}

// CreateLink handles short code generation, collision retry, password hashing, and database insertion.
func (s *ShortenerService) CreateLink(ctx context.Context, req *domain.CreateLinkRequest) (*domain.Link, error) {
	if err := s.ValidateDestinationURL(req.OriginalURL); err != nil {
		return nil, err
	}

	if req.ExpiredURL != nil && *req.ExpiredURL != "" {
		if err := s.ValidateDestinationURL(*req.ExpiredURL); err != nil {
			return nil, fmt.Errorf("invalid expired fallback URL: %w", err)
		}
	}

	var shortCode string
	isCustom := false

	if req.CustomSlug != "" {
		trimmedSlug := strings.TrimSpace(req.CustomSlug)
		if !validSlugRegex.MatchString(trimmedSlug) {
			return nil, domain.ErrInvalidSlug
		}
		shortCode = trimmedSlug
		isCustom = true
	}

	link := &domain.Link{
		DomainID:       req.DomainID,
		OriginalURL:    req.OriginalURL,
		Title:          req.Title,
		IsActive:       true,
		ExpiredURL:     req.ExpiredURL,
		TargetingRules: req.TargetingRules,
		OGTitle:        req.OGTitle,
		OGDescription:  req.OGDescription,
		OGImage:        req.OGImage,
		Tags:           req.Tags,
		ExpiresAt:      req.ExpiresAt,
	}

	if req.Password != nil && strings.TrimSpace(*req.Password) != "" {
		hashed, err := s.HashPassword(*req.Password)
		if err != nil {
			return nil, err
		}
		link.PasswordHash = &hashed
		link.IsPasswordProtected = true
	}

	if isCustom {
		link.ShortCode = shortCode
		if err := s.repo.Create(ctx, link); err != nil {
			return nil, err
		}
	} else {
		maxRetries := 3
		var lastErr error
		for i := 0; i < maxRetries; i++ {
			code, err := base62.GenerateRandom(7)
			if err != nil {
				return nil, err
			}
			link.ShortCode = code
			err = s.repo.Create(ctx, link)
			if err == nil {
				lastErr = nil
				break
			}
			if errors.Is(err, domain.ErrSlugAlreadyExists) {
				lastErr = err
				continue
			}
			return nil, err
		}

		if lastErr != nil {
			return nil, fmt.Errorf("failed to generate unique short code after %d attempts: %w", maxRetries, lastErr)
		}
	}

	link.ShortURL = fmt.Sprintf("%s/%s", s.baseURL, link.ShortCode)
	if s.cacheRepo != nil {
		_ = s.cacheRepo.InvalidateLink(ctx, link.DomainID, link.ShortCode)
	}
	return link, nil
}

// BulkCreateLinks creates up to 100 links atomically in one transaction.
func (s *ShortenerService) BulkCreateLinks(ctx context.Context, requests []domain.CreateLinkRequest) ([]*domain.Link, error) {
	if len(requests) == 0 {
		return []*domain.Link{}, nil
	}
	if len(requests) > 100 {
		return nil, domain.ErrBulkLimitExceeded
	}

	linksToCreate := make([]*domain.Link, 0, len(requests))
	for _, req := range requests {
		if err := s.ValidateDestinationURL(req.OriginalURL); err != nil {
			return nil, fmt.Errorf("invalid URL [%s]: %w", req.OriginalURL, err)
		}

		shortCode := req.CustomSlug
		if shortCode == "" {
			code, err := base62.GenerateRandom(7)
			if err != nil {
				return nil, err
			}
			shortCode = code
		}

		link := &domain.Link{
			DomainID:       req.DomainID,
			ShortCode:      shortCode,
			OriginalURL:    req.OriginalURL,
			Title:          req.Title,
			IsActive:       true,
			ExpiredURL:     req.ExpiredURL,
			TargetingRules: req.TargetingRules,
			OGTitle:        req.OGTitle,
			OGDescription:  req.OGDescription,
			OGImage:        req.OGImage,
			Tags:           req.Tags,
			ExpiresAt:      req.ExpiresAt,
		}

		if req.Password != nil && strings.TrimSpace(*req.Password) != "" {
			hashed, err := s.HashPassword(*req.Password)
			if err != nil {
				return nil, err
			}
			link.PasswordHash = &hashed
			link.IsPasswordProtected = true
		}

		linksToCreate = append(linksToCreate, link)
	}

	if err := s.repo.BulkCreate(ctx, linksToCreate); err != nil {
		return nil, err
	}

	for _, l := range linksToCreate {
		l.ShortURL = fmt.Sprintf("%s/%s", s.baseURL, l.ShortCode)
		if s.cacheRepo != nil {
			_ = s.cacheRepo.InvalidateLink(ctx, l.DomainID, l.ShortCode)
		}
	}

	return linksToCreate, nil
}

// ResolveLink looks up a short link for redirection and validates its status.
func (s *ShortenerService) ResolveLink(ctx context.Context, domainID *int64, shortCode string) (*domain.Link, error) {
	link, err := s.repo.GetByCode(ctx, domainID, shortCode)
	if err != nil {
		return nil, err
	}

	if !link.IsActive {
		return nil, domain.ErrLinkInactive
	}

	if link.ExpiresAt != nil && link.ExpiresAt.Before(time.Now().UTC()) {
		if link.ExpiredURL != nil && *link.ExpiredURL != "" {
			return &domain.Link{
				OriginalURL: *link.ExpiredURL,
				IsActive:    true,
			}, nil
		}
		return nil, domain.ErrLinkExpired
	}

	return link, nil
}

// GetLink fetches link by ID and adds full ShortURL.
func (s *ShortenerService) GetLink(ctx context.Context, id int64) (*domain.Link, error) {
	link, err := s.repo.GetByID(ctx, id)
	if err != nil {
		return nil, err
	}
	link.ShortURL = fmt.Sprintf("%s/%s", s.baseURL, link.ShortCode)
	return link, nil
}

// ListLinks fetches paginated links with optional tag and search filters.
func (s *ShortenerService) ListLinks(ctx context.Context, domainID *int64, tag, search string, page, limit int) ([]*domain.Link, int64, error) {
	if page < 1 {
		page = 1
	}
	if limit < 1 || limit > 100 {
		limit = 20
	}
	offset := (page - 1) * limit

	links, total, err := s.repo.ListWithFilter(ctx, domainID, tag, search, offset, limit)
	if err != nil {
		return nil, 0, err
	}

	for _, l := range links {
		l.ShortURL = fmt.Sprintf("%s/%s", s.baseURL, l.ShortCode)
	}

	return links, total, nil
}

// UpdateLink modifies an existing link.
func (s *ShortenerService) UpdateLink(ctx context.Context, id int64, req *domain.UpdateLinkRequest) (*domain.Link, error) {
	if req.OriginalURL != nil {
		if err := s.ValidateDestinationURL(*req.OriginalURL); err != nil {
			return nil, err
		}
	}
	if req.ExpiredURL != nil && *req.ExpiredURL != "" {
		if err := s.ValidateDestinationURL(*req.ExpiredURL); err != nil {
			return nil, fmt.Errorf("invalid expired fallback URL: %w", err)
		}
	}

	var passwordHash *string
	if req.Password != nil {
		if *req.Password == "" {
			empty := ""
			passwordHash = &empty
		} else {
			hashed, err := s.HashPassword(*req.Password)
			if err != nil {
				return nil, err
			}
			passwordHash = &hashed
		}
	}

	link, err := s.repo.Update(ctx, id, req, passwordHash)
	if err != nil {
		return nil, err
	}
	link.ShortURL = fmt.Sprintf("%s/%s", s.baseURL, link.ShortCode)

	if s.cacheRepo != nil {
		_ = s.cacheRepo.InvalidateLink(ctx, link.DomainID, link.ShortCode)
	}

	return link, nil
}

// DeleteLink removes a link and invalidates cache.
func (s *ShortenerService) DeleteLink(ctx context.Context, id int64) error {
	link, err := s.repo.GetByID(ctx, id)
	if err != nil {
		return err
	}

	if err := s.repo.Delete(ctx, id); err != nil {
		return err
	}

	if s.cacheRepo != nil {
		_ = s.cacheRepo.InvalidateLink(ctx, link.DomainID, link.ShortCode)
	}

	return nil
}

// IncrementClicks increments click count.
func (s *ShortenerService) IncrementClicks(ctx context.Context, id int64) error {
	return s.repo.IncrementClicks(ctx, id)
}
