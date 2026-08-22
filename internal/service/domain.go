package service

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"fmt"
	"net"
	"strings"

	"github.com/distributed-url-shortener/internal/domain"
	"github.com/distributed-url-shortener/internal/repository/postgres"
)

type DomainService struct {
	domainRepo *postgres.DomainRepository
}

func NewDomainService(domainRepo *postgres.DomainRepository) *DomainService {
	return &DomainService{domainRepo: domainRepo}
}

// RegisterDomain registers a new custom domain and returns it with the DNS verification token.
func (s *DomainService) RegisterDomain(ctx context.Context, req *domain.CreateDomainRequest) (*domain.CustomDomain, error) {
	hostname := strings.ToLower(strings.TrimSpace(req.Domain))
	if hostname == "" {
		return nil, fmt.Errorf("domain name cannot be empty")
	}

	// Generate a secure random verification token
	tokenBytes := make([]byte, 16)
	if _, err := rand.Read(tokenBytes); err != nil {
		return nil, fmt.Errorf("failed to generate verification token: %w", err)
	}
	token := "chk_" + hex.EncodeToString(tokenBytes)

	d := &domain.CustomDomain{
		Domain:            hostname,
		VerificationToken: token,
	}

	if err := s.domainRepo.Create(ctx, d); err != nil {
		return nil, err
	}

	return d, nil
}

// VerifyDomain performs a DNS TXT lookup to confirm the verification token is present.
func (s *DomainService) VerifyDomain(ctx context.Context, id int64) (*domain.CustomDomain, error) {
	d, err := s.domainRepo.GetByID(ctx, id)
	if err != nil {
		return nil, err
	}

	if d.IsVerified {
		return d, nil // Already verified
	}

	// DNS TXT record lookup: expects _shortpulse-verify.{domain} TXT token
	verifyHost := fmt.Sprintf("_shortpulse-verify.%s", d.Domain)
	txtRecords, err := net.LookupTXT(verifyHost)
	if err != nil {
		return nil, fmt.Errorf("DNS TXT lookup failed for %s: please add a TXT record %q with value %q", verifyHost, verifyHost, d.VerificationToken)
	}

	verified := false
	for _, record := range txtRecords {
		if strings.TrimSpace(record) == d.VerificationToken {
			verified = true
			break
		}
	}

	if !verified {
		return nil, fmt.Errorf("DNS verification failed: TXT record for %q must contain %q", verifyHost, d.VerificationToken)
	}

	if err := s.domainRepo.MarkVerified(ctx, id); err != nil {
		return nil, err
	}

	d.IsVerified = true
	return d, nil
}

// ListDomains returns all registered domains.
func (s *DomainService) ListDomains(ctx context.Context) ([]*domain.CustomDomain, error) {
	return s.domainRepo.List(ctx)
}

// DeleteDomain removes a custom domain.
func (s *DomainService) DeleteDomain(ctx context.Context, id int64) error {
	return s.domainRepo.Delete(ctx, id)
}

// ResolveDomain looks up a custom domain by its hostname for Host header routing.
// Returns nil (not an error) if the host is the default system domain.
func (s *DomainService) ResolveDomain(ctx context.Context, host string) (*domain.CustomDomain, error) {
	// Strip port from host header
	hostname := host
	if h, _, err := net.SplitHostPort(host); err == nil {
		hostname = h
	}

	d, err := s.domainRepo.GetByDomain(ctx, hostname)
	if err != nil {
		return nil, err
	}

	if !d.IsVerified {
		return nil, domain.ErrDomainNotVerified
	}

	return d, nil
}
