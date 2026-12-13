package dashboardauth

import (
	"context"
	"crypto/rand"
	"crypto/subtle"
	"encoding/base64"
	"encoding/json"
	"errors"
	"net/http"
	"net/url"
	"strings"
	"time"

	"github.com/coreos/go-oidc/v3/oidc"
	"github.com/go-chi/chi/v5"
	"github.com/redis/go-redis/v9"
	"golang.org/x/oauth2"
)

const (
	sessionCookie = "__Host-ffastlink-session"
	loginCookie   = "__Host-ffastlink-login"
	loginLifetime = 5 * time.Minute
)

type Auth struct {
	provider *provider
	redis    *redis.Client
	now      func() time.Time
}

type pendingLogin struct {
	Binding    string
	Verifier   string
	Nonce      string
	ReturnPath string
}

type identityKey struct{}

func New(client *redis.Client, cfg Config) (*Auth, error) {
	if !validIssuer(cfg.Issuer) || cfg.ClientID == "" || cfg.ClientSecret == "" ||
		!strings.HasPrefix(cfg.Group, "/") || cfg.DashboardURL == "" {
		return nil, errors.New("split mode requires OIDC_ISSUER, OIDC_CLIENT_ID, OIDC_CLIENT_SECRET, and OIDC_GROUP")
	}
	return &Auth{
		provider: &provider{config: cfg, http: &http.Client{Timeout: 5 * time.Second}},
		redis:    client, now: time.Now,
	}, nil
}

func (a *Auth) Register(r chi.Router, originCheck func(http.Handler) http.Handler) {
	r.Get("/auth/login", a.login)
	r.Get("/auth/callback", a.callback)
	r.With(originCheck).Post("/auth/logout", a.logout)
	r.Get("/auth/signed-out", func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		_, _ = w.Write([]byte(`<!doctype html><html lang="en"><title>Signed out of FFASTLINK</title><p>Signed out of FFASTLINK.</p><a href="/auth/login">Sign in</a></html>`))
	})
}

func (a *Auth) Require(api bool) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			id := cookieValue(r, sessionCookie)
			if id != "" {
				identity, err := a.authenticate(r.Context(), id)
				if err == nil {
					next.ServeHTTP(w, r.WithContext(context.WithValue(r.Context(), identityKey{}, identity)))
					return
				}
				if !errors.Is(err, errNoSession) {
					http.Error(w, "Sign-in temporarily unavailable", http.StatusServiceUnavailable)
					return
				}
				setCookie(w, sessionCookie, "", -1)
			}
			if api {
				w.Header().Set("Content-Type", "application/json")
				w.WriteHeader(http.StatusUnauthorized)
				_, _ = w.Write([]byte(`{"error":"Sign-in required"}`))
				return
			}
			http.Redirect(w, r, "/auth/login?"+url.Values{"return_to": {safeReturn(r.URL.RequestURI())}}.Encode(), http.StatusSeeOther)
		})
	}
}

func (a *Auth) Me(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(r.Context().Value(identityKey{}).(Identity))
}

func (a *Auth) login(w http.ResponseWriter, r *http.Request) {
	ctx := a.provider.requestContext(r.Context())
	conf, _, err := a.provider.configForRequest(ctx)
	if err != nil {
		http.Error(w, "Sign-in temporarily unavailable", http.StatusServiceUnavailable)
		return
	}
	state, stateErr := randomID()
	binding, bindingErr := randomID()
	nonce, nonceErr := randomID()
	if stateErr != nil || bindingErr != nil || nonceErr != nil {
		http.Error(w, "Sign-in temporarily unavailable", http.StatusServiceUnavailable)
		return
	}
	verifier := oauth2.GenerateVerifier()
	pending := pendingLogin{
		Binding: binding, Verifier: verifier, Nonce: nonce,
		ReturnPath: safeReturn(r.URL.Query().Get("return_to")),
	}
	raw, err := json.Marshal(pending)
	if err != nil || a.redis.Set(ctx, "ffastlink:auth:login:"+state, raw, loginLifetime).Err() != nil {
		http.Error(w, "Sign-in temporarily unavailable", http.StatusServiceUnavailable)
		return
	}
	setCookie(w, loginCookie, binding, int(loginLifetime.Seconds()))
	http.Redirect(w, r, conf.AuthCodeURL(state, oauth2.S256ChallengeOption(verifier), oidc.Nonce(nonce)), http.StatusSeeOther)
}

func (a *Auth) callback(w http.ResponseWriter, r *http.Request) {
	binding := cookieValue(r, loginCookie)
	state := r.URL.Query().Get("state")
	if binding == "" || !validID(state) {
		http.Error(w, "Invalid sign-in request", http.StatusBadRequest)
		return
	}
	ctx := a.provider.requestContext(r.Context())
	raw, err := a.redis.GetDel(ctx, "ffastlink:auth:login:"+state).Bytes()
	if err != nil && !errors.Is(err, redis.Nil) {
		http.Error(w, "Sign-in temporarily unavailable", http.StatusServiceUnavailable)
		return
	}
	var pending pendingLogin
	if err != nil || json.Unmarshal(raw, &pending) != nil ||
		subtle.ConstantTimeCompare([]byte(binding), []byte(pending.Binding)) != 1 {
		http.Error(w, "Invalid or expired sign-in request", http.StatusBadRequest)
		return
	}
	setCookie(w, loginCookie, "", -1)
	code := r.URL.Query().Get("code")
	if code == "" || r.URL.Query().Has("error") {
		http.Error(w, "Sign-in was not completed", http.StatusUnauthorized)
		return
	}
	conf, verifier, err := a.provider.configForRequest(ctx)
	if err != nil {
		http.Error(w, "Sign-in temporarily unavailable", http.StatusServiceUnavailable)
		return
	}
	token, err := conf.Exchange(ctx, code, oauth2.VerifierOption(pending.Verifier))
	if err != nil {
		http.Error(w, "Could not complete sign-in", http.StatusUnauthorized)
		return
	}
	creds, err := a.provider.identity(ctx, verifier, token, pending.Nonce)
	if errors.Is(err, errForbidden) {
		http.Error(w, "FFASTLINK team membership is required", http.StatusForbidden)
		return
	}
	if err != nil {
		http.Error(w, "Could not verify sign-in", http.StatusUnauthorized)
		return
	}

	id, err := randomID()
	if err != nil {
		http.Error(w, "Sign-in temporarily unavailable", http.StatusServiceUnavailable)
		return
	}
	now := a.now()
	payload, err := json.Marshal(newSession(creds, now.Add(absoluteLifetime), now))
	if err != nil {
		http.Error(w, "Sign-in temporarily unavailable", http.StatusServiceUnavailable)
		return
	}
	old := cookieValue(r, sessionCookie)
	_, err = a.redis.TxPipelined(ctx, func(pipe redis.Pipeliner) error {
		pipe.Set(ctx, sessionKey(id), payload, idleLifetime)
		if old != "" {
			pipe.Del(ctx, sessionKey(old))
		}
		return nil
	})
	if err != nil {
		http.Error(w, "Sign-in temporarily unavailable", http.StatusServiceUnavailable)
		return
	}
	setCookie(w, sessionCookie, id, int(absoluteLifetime.Seconds()))
	http.Redirect(w, r, pending.ReturnPath, http.StatusSeeOther)
}

func (a *Auth) logout(w http.ResponseWriter, r *http.Request) {
	id := cookieValue(r, sessionCookie)
	if id != "" {
		if err := a.redis.Del(r.Context(), sessionKey(id)).Err(); err != nil {
			http.Error(w, "Sign-out temporarily unavailable", http.StatusServiceUnavailable)
			return
		}
	}
	setCookie(w, sessionCookie, "", -1)
	setCookie(w, loginCookie, "", -1)
	w.WriteHeader(http.StatusNoContent)
}

func setCookie(w http.ResponseWriter, name, value string, maxAge int) {
	http.SetCookie(w, &http.Cookie{
		Name: name, Value: value, Path: "/", MaxAge: maxAge,
		HttpOnly: true, Secure: true, SameSite: http.SameSiteLaxMode,
	})
}

func randomID() (string, error) {
	var bytes [32]byte
	if _, err := rand.Read(bytes[:]); err != nil {
		return "", err
	}
	return base64.RawURLEncoding.EncodeToString(bytes[:]), nil
}

func validID(id string) bool {
	if len(id) != base64.RawURLEncoding.EncodedLen(32) {
		return false
	}
	_, err := base64.RawURLEncoding.Strict().DecodeString(id)
	return err == nil
}

func cookieValue(r *http.Request, name string) string {
	c, err := r.Cookie(name)
	if err != nil || !validID(c.Value) {
		return ""
	}
	return c.Value
}

func safeReturn(raw string) string {
	u, err := url.ParseRequestURI(raw)
	if err != nil || !strings.HasPrefix(raw, "/") || strings.HasPrefix(raw, "//") ||
		u.IsAbs() || u.Host != "" || u.RawPath != "" {
		return "/"
	}
	switch u.Path {
	case "/", "/analytics", "/settings":
		return u.RequestURI()
	default:
		return "/"
	}
}
