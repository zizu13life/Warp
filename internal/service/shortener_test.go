package service

import (
	"errors"
	"testing"

	"github.com/distributed-url-shortener/internal/domain"
)

func TestShortenerService_ValidateDestinationURL(t *testing.T) {
	svc := NewShortenerService(nil, nil, "http://localhost:8080")

	validURLs := []string{
		"https://google.com",
		"http://example.com/some/path?param=1#anchor",
		"https://subdomain.domain.co.uk/test",
		"https://github.com/google/go-safeweb",
	}

	for _, u := range validURLs {
		if err := svc.ValidateDestinationURL(u); err != nil {
			t.Errorf("Expected valid for URL %q, got error: %v", u, err)
		}
	}

	invalidURLs := []struct {
		url string
		err error
	}{
		{"ftp://ftp.is.co.za.example.org/", domain.ErrInvalidURL},
		{"javascript:alert('xss')", domain.ErrInvalidURL},
		{"data:text/html,<h1>test</h1>", domain.ErrInvalidURL},
		{"http://localhost:3000", domain.ErrInvalidURL},
		{"http://127.0.0.1:8080", domain.ErrInvalidURL},
		{"http://10.0.0.1/admin", domain.ErrInvalidURL},
		{"http://192.168.1.1/secret", domain.ErrInvalidURL},
		{"http://169.254.169.254/latest/meta-data/", domain.ErrInvalidURL},
		{"http://internal.service.local", domain.ErrInvalidURL},
	}

	for _, tc := range invalidURLs {
		err := svc.ValidateDestinationURL(tc.url)
		if err == nil {
			t.Errorf("Expected error for URL %q, got nil", tc.url)
		} else if !errors.Is(err, tc.err) {
			t.Errorf("Expected error %v for URL %q, got %v", tc.err, tc.url, err)
		}
	}
}
