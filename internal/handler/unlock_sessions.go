package handler

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"fmt"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/distributed-url-shortener/internal/domain"
)

const unlockLifetime = 24 * time.Hour

type UnlockSessions struct {
	Key    []byte
	Secure bool
}

func (s UnlockSessions) signature(link *domain.Link, expires string) string {
	mac := hmac.New(sha256.New, s.Key)
	fmt.Fprintf(mac, "%d:%s:%s", link.ID, expires, *link.PasswordHash)
	return base64.RawURLEncoding.EncodeToString(mac.Sum(nil))
}

func (s UnlockSessions) cookie(link *domain.Link, now time.Time) *http.Cookie {
	expires := now.Add(unlockLifetime)
	stamp := strconv.FormatInt(expires.Unix(), 10)
	return &http.Cookie{
		Name:  fmt.Sprintf("ffastlink_unlock_%d", link.ID),
		Value: stamp + "." + s.signature(link, stamp),
		Path:  "/", Expires: expires, MaxAge: int(unlockLifetime.Seconds()),
		HttpOnly: true, Secure: s.Secure, SameSite: http.SameSiteLaxMode,
	}
}

func (s UnlockSessions) valid(r *http.Request, link *domain.Link, now time.Time) bool {
	cookie, err := r.Cookie(fmt.Sprintf("ffastlink_unlock_%d", link.ID))
	if err != nil || link.PasswordHash == nil {
		return false
	}
	stamp, signature, ok := strings.Cut(cookie.Value, ".")
	expires, err := strconv.ParseInt(stamp, 10, 64)
	return ok && err == nil && now.Unix() < expires &&
		hmac.Equal([]byte(signature), []byte(s.signature(link, stamp)))
}
