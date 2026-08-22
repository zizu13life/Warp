package domain

import (
	"errors"
	"time"
)

var (
	ErrLinkNotFound        = errors.New("short link not found")
	ErrLinkExpired         = errors.New("short link has expired")
	ErrLinkInactive        = errors.New("short link is disabled")
	ErrInvalidURL          = errors.New("invalid or disallowed destination URL")
	ErrSlugAlreadyExists   = errors.New("custom slug is already in use for this domain")
	ErrInvalidSlug         = errors.New("invalid slug format: must be 2-64 alphanumeric characters, hyphens or underscores")
	ErrDomainNotFound      = errors.New("custom domain not found")
	ErrDomainNotVerified   = errors.New("custom domain is not verified")
	ErrDomainAlreadyExists = errors.New("domain already registered")
	ErrInvalidPassword     = errors.New("invalid password")
	ErrPasswordRequired    = errors.New("link is password protected")
	ErrBulkLimitExceeded   = errors.New("maximum 100 links can be created in a single bulk request")
)

type Link struct {
	ID                  int64           `json:"id"`
	DomainID            *int64          `json:"domain_id,omitempty"`
	ShortCode           string          `json:"short_code"`
	ShortURL            string          `json:"short_url,omitempty"`
	OriginalURL         string          `json:"original_url"`
	Title               *string         `json:"title,omitempty"`
	IsActive            bool            `json:"is_active"`
	IsPasswordProtected bool            `json:"is_password_protected"`
	PasswordHash        *string         `json:"-"`
	ExpiredURL          *string         `json:"expired_url,omitempty"`
	TargetingRules      []TargetingRule `json:"targeting_rules,omitempty"`
	OGTitle             *string         `json:"og_title,omitempty"`
	OGDescription       *string         `json:"og_description,omitempty"`
	OGImage             *string         `json:"og_image,omitempty"`
	Tags                []string        `json:"tags,omitempty"`
	ClicksCount         int64           `json:"clicks_count"`
	ExpiresAt           *time.Time      `json:"expires_at,omitempty"`
	CreatedAt           time.Time       `json:"created_at"`
	UpdatedAt           time.Time       `json:"updated_at"`
}

type CreateLinkRequest struct {
	OriginalURL    string          `json:"original_url"`
	CustomSlug     string          `json:"custom_slug,omitempty"`
	DomainID       *int64          `json:"domain_id,omitempty"`
	Title          *string         `json:"title,omitempty"`
	Password       *string         `json:"password,omitempty"`
	ExpiredURL     *string         `json:"expired_url,omitempty"`
	TargetingRules []TargetingRule `json:"targeting_rules,omitempty"`
	OGTitle        *string         `json:"og_title,omitempty"`
	OGDescription  *string         `json:"og_description,omitempty"`
	OGImage        *string         `json:"og_image,omitempty"`
	Tags           []string        `json:"tags,omitempty"`
	ExpiresAt      *time.Time      `json:"expires_at,omitempty"`
}

type UpdateLinkRequest struct {
	OriginalURL    *string         `json:"original_url,omitempty"`
	Title          *string         `json:"title,omitempty"`
	IsActive       *bool           `json:"is_active,omitempty"`
	Password       *string         `json:"password,omitempty"`
	ExpiredURL     *string         `json:"expired_url,omitempty"`
	TargetingRules []TargetingRule `json:"targeting_rules,omitempty"`
	OGTitle        *string         `json:"og_title,omitempty"`
	OGDescription  *string         `json:"og_description,omitempty"`
	OGImage        *string         `json:"og_image,omitempty"`
	Tags           []string        `json:"tags,omitempty"`
	ExpiresAt      *time.Time      `json:"expires_at,omitempty"`
}

type UnlockLinkRequest struct {
	Password string `json:"password"`
}

type BulkCreateLinkRequest struct {
	Links []CreateLinkRequest `json:"links"`
}

type BulkCreateLinkResponse struct {
	Links []*Link `json:"links"`
}
