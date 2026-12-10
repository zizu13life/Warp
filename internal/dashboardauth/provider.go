package dashboardauth

import (
	"context"
	"errors"
	"net/http"
	"net/url"
	"slices"
	"strings"
	"sync"
	"time"

	"github.com/coreos/go-oidc/v3/oidc"
	"golang.org/x/oauth2"
)

var errInvalidIdentity = errors.New("invalid Keycloak identity")
var errForbidden = errors.New("Keycloak team membership required")

type Config struct {
	Issuer       string
	ClientID     string
	ClientSecret string
	Group        string
	DashboardURL string
}

type Identity struct {
	Issuer  string `json:"issuer"`
	Subject string `json:"subject"`
	Name    string `json:"name,omitempty"`
	Email   string `json:"email,omitempty"`
}

type credentials struct {
	Identity
	RefreshToken string    `json:"refresh_token"`
	TokenExpires time.Time `json:"token_expires"`
}

type provider struct {
	config Config
	http   *http.Client

	mu       sync.Mutex
	endpoint *oidc.Provider
}

func (p *provider) configForRequest(ctx context.Context) (oauth2.Config, *oidc.IDTokenVerifier, error) {
	p.mu.Lock()
	defer p.mu.Unlock()

	if p.endpoint == nil {
		endpoint, err := oidc.NewProvider(ctx, p.config.Issuer)
		if err != nil {
			return oauth2.Config{}, nil, err
		}
		p.endpoint = endpoint
	}
	return oauth2.Config{
		ClientID: p.config.ClientID, ClientSecret: p.config.ClientSecret,
		RedirectURL: p.config.DashboardURL + "/auth/callback",
		Endpoint:    p.endpoint.Endpoint(), Scopes: []string{oidc.ScopeOpenID, "profile", "email"},
	}, p.endpoint.Verifier(&oidc.Config{ClientID: p.config.ClientID}), nil
}

func (p *provider) requestContext(ctx context.Context) context.Context {
	return oidc.ClientContext(ctx, p.http)
}

func (p *provider) identity(ctx context.Context, verifier *oidc.IDTokenVerifier, token *oauth2.Token, nonce string) (credentials, error) {
	raw, _ := token.Extra("id_token").(string)
	if raw == "" || token.RefreshToken == "" {
		return credentials{}, errInvalidIdentity
	}
	id, err := verifier.Verify(ctx, raw)
	if err != nil || id.Subject == "" || (nonce != "" && id.Nonce != nonce) {
		return credentials{}, errInvalidIdentity
	}
	var claims struct {
		Name   string   `json:"name"`
		Email  string   `json:"email"`
		AZP    string   `json:"azp"`
		Groups []string `json:"groups"`
	}
	if err := id.Claims(&claims); err != nil ||
		(claims.AZP != "" && claims.AZP != p.config.ClientID) ||
		(len(id.Audience) > 1 && claims.AZP == "") {
		return credentials{}, errInvalidIdentity
	}
	if !slices.Contains(claims.Groups, p.config.Group) {
		return credentials{}, errForbidden
	}
	return credentials{
		Identity:     Identity{Issuer: id.Issuer, Subject: id.Subject, Name: claims.Name, Email: claims.Email},
		RefreshToken: token.RefreshToken, TokenExpires: id.Expiry,
	}, nil
}

func validIssuer(raw string) bool {
	u, err := url.Parse(raw)
	return err == nil && u.Scheme == "https" && u.Hostname() != "" && u.User == nil &&
		u.Path != "" && u.RawQuery == "" && !u.ForceQuery && u.Fragment == "" && !strings.HasSuffix(raw, "/")
}
