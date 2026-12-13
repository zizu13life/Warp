package handler

import (
	"net/http/httptest"
	"testing"
	"time"

	"github.com/distributed-url-shortener/internal/domain"
)

func TestUnlockSession(t *testing.T) {
	now := time.Unix(10_000, 0)
	hash := "stored password hash"
	link := &domain.Link{ID: 17, PasswordHash: &hash}
	sessions := UnlockSessions{Key: []byte("test key"), Secure: true}
	cookie := sessions.cookie(link, now)
	if !cookie.Secure || !cookie.HttpOnly || cookie.Domain != "" {
		t.Fatal("unlock cookie must be host-only, Secure, and HttpOnly")
	}
	request := httptest.NewRequest("GET", "https://go.ffast.one/short", nil)
	request.AddCookie(cookie)
	if !sessions.valid(request, link, now) {
		t.Fatal("valid session rejected")
	}
	if sessions.valid(request, link, now.Add(unlockLifetime)) {
		t.Fatal("expired session accepted")
	}
	hash = "changed password hash"
	if sessions.valid(request, link, now) {
		t.Fatal("session stayed valid after password change")
	}
	hash = "stored password hash"
	cookie.Value += "bad"
	request = httptest.NewRequest("GET", "https://go.ffast.one/short", nil)
	request.AddCookie(cookie)
	if sessions.valid(request, link, now) {
		t.Fatal("invalid session accepted")
	}
}
