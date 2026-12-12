package dashboardauth

import (
	"crypto"
	"crypto/rand"
	"crypto/rsa"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"net/url"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/alicebob/miniredis/v2"
	"github.com/go-chi/chi/v5"
	"github.com/redis/go-redis/v9"
	"golang.org/x/oauth2"
)

const fixtureOrigin = "https://ffastlink.example.test"

type authFixture struct {
	app     *Auth
	router  chi.Router
	redis   *miniredis.Miniredis
	refresh atomic.Int32
	removed atomic.Bool
	issuer  string

	mu        sync.Mutex
	nonce     string
	challenge string
}

func setupAuth(t *testing.T) *authFixture {
	t.Helper()
	f := &authFixture{redis: miniredis.RunT(t)}
	key, err := rsa.GenerateKey(rand.Reader, 2048)
	if err != nil {
		t.Fatal(err)
	}
	base64url := base64.RawURLEncoding
	name := "/realms/ffast"
	mux := http.NewServeMux()
	mux.HandleFunc(name+"/.well-known/openid-configuration", func(w http.ResponseWriter, _ *http.Request) {
		_ = json.NewEncoder(w).Encode(map[string]any{
			"issuer": f.issuer, "authorization_endpoint": f.issuer + "/authorize",
			"token_endpoint": f.issuer + "/token", "jwks_uri": f.issuer + "/keys",
			"id_token_signing_alg_values_supported": []string{"RS256"},
		})
	})
	mux.HandleFunc(name+"/keys", func(w http.ResponseWriter, _ *http.Request) {
		_ = json.NewEncoder(w).Encode(map[string]any{"keys": []map[string]string{{
			"kty": "RSA", "kid": "fixture", "alg": "RS256", "n": base64url.EncodeToString(key.N.Bytes()),
			"e": base64url.EncodeToString([]byte{1, 0, 1}),
		}}})
	})
	mux.HandleFunc(name+"/token", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		if id, secret, ok := r.BasicAuth(); !ok || id != "ffastlink" || secret != "fixture-secret" {
			http.Error(w, `{"error":"invalid_client"}`, http.StatusUnauthorized)
			return
		}
		f.mu.Lock()
		nonce, challenge := f.nonce, f.challenge
		f.mu.Unlock()
		refresh := r.FormValue("grant_type") == "refresh_token"
		code := r.FormValue("code")
		groups := []string{"/ffastlink-team"}
		rotation := 0
		if refresh {
			nonce = ""
			rotation = int(f.refresh.Add(1))
			if r.FormValue("refresh_token") != fmt.Sprintf("refresh-%d", rotation-1) {
				http.Error(w, `{"error":"invalid_grant"}`, http.StatusBadRequest)
				return
			}
			if f.removed.Load() {
				groups = nil
			}
		} else if oauth2.S256ChallengeFromVerifier(r.FormValue("code_verifier")) != challenge {
			http.Error(w, `{"error":"invalid_grant"}`, http.StatusBadRequest)
			return
		}
		if code == "nonmember" {
			groups = nil
		}
		if code == "wrong-nonce" {
			nonce = "wrong"
		}
		claims, _ := json.Marshal(map[string]any{
			"sub": "team-user", "iss": f.issuer, "aud": "ffastlink", "nonce": nonce, "groups": groups,
			"exp": time.Now().Add(10 * time.Minute).Unix(), "iat": time.Now().Unix(), "name": "Team User",
		})
		unsigned := base64url.EncodeToString([]byte(`{"alg":"RS256","kid":"fixture"}`)) + "." + base64url.EncodeToString(claims)
		hash := sha256.Sum256([]byte(unsigned))
		signature, err := rsa.SignPKCS1v15(rand.Reader, key, crypto.SHA256, hash[:])
		if err != nil {
			http.Error(w, "Fixture signature failure", http.StatusInternalServerError)
			return
		}
		_ = json.NewEncoder(w).Encode(map[string]any{
			"access_token": "access", "token_type": "Bearer", "id_token": unsigned + "." + base64url.EncodeToString(signature),
			"refresh_token": fmt.Sprintf("refresh-%d", rotation), "expires_in": 600,
		})
	})
	server := httptest.NewTLSServer(mux)
	t.Cleanup(server.Close)
	f.issuer = server.URL + name
	client := redis.NewClient(&redis.Options{Addr: f.redis.Addr()})
	t.Cleanup(func() { _ = client.Close() })
	f.app, err = New(client, Config{Issuer: f.issuer, ClientID: "ffastlink", ClientSecret: "fixture-secret", Group: "/ffastlink-team", DashboardURL: fixtureOrigin})
	if err != nil {
		t.Fatal(err)
	}
	f.app.provider.http = server.Client()
	f.router = chi.NewRouter()
	f.app.Register(f.router, func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			if r.Header.Get("Origin") != fixtureOrigin {
				w.WriteHeader(http.StatusForbidden)
				return
			}
			next.ServeHTTP(w, r)
		})
	})
	f.router.With(f.app.Require(true)).Get("/api/v1/me", f.app.Me)
	f.router.With(f.app.Require(false)).Get("/analytics", func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusOK)
	})
	return f
}

func (f *authFixture) request(method, path string, cookie *http.Cookie, origin string) *httptest.ResponseRecorder {
	r := httptest.NewRequest(method, fixtureOrigin+path, nil)
	if cookie != nil {
		r.AddCookie(cookie)
	}
	if origin != "" {
		r.Header.Set("Origin", origin)
	}
	w := httptest.NewRecorder()
	f.router.ServeHTTP(w, r)
	return w
}

func (f *authFixture) begin(t *testing.T, path string) (string, *http.Cookie) {
	t.Helper()
	res := f.request("GET", "/auth/login?"+url.Values{"return_to": {path}}.Encode(), nil, "")
	requireStatus(t, res, http.StatusSeeOther)
	redirect, err := url.Parse(res.Header().Get("Location"))
	if err != nil {
		t.Fatal(err)
	}
	q := redirect.Query()
	if q.Get("code_challenge_method") != "S256" || q.Get("nonce") == "" || !validID(q.Get("state")) {
		t.Fatal("login did not start a bound OIDC request")
	}
	f.mu.Lock()
	f.nonce, f.challenge = q.Get("nonce"), q.Get("code_challenge")
	f.mu.Unlock()
	return "/auth/callback?state=" + q.Get("state"), findCookie(t, res, loginCookie)
}

func (f *authFixture) signedIn(t *testing.T) *http.Cookie {
	t.Helper()
	callback, pending := f.begin(t, "/")
	result := f.request("GET", callback+"&code=member", pending, "")
	requireStatus(t, result, http.StatusSeeOther)
	return findCookie(t, result, sessionCookie)
}

func findCookie(t *testing.T, res *httptest.ResponseRecorder, name string) *http.Cookie {
	t.Helper()
	for _, cookie := range res.Result().Cookies() {
		if cookie.Name == name {
			return cookie
		}
	}
	t.Fatalf("missing cookie %s", name)
	return nil
}

func requireStatus(t *testing.T, res *httptest.ResponseRecorder, status int) {
	t.Helper()
	if res.Code != status {
		t.Fatalf("status %d, want %d, body %q", res.Code, status, res.Body.String())
	}
}

func TestDashboardLoginAndLogout(t *testing.T) {
	f := setupAuth(t)
	requireStatus(t, f.request("GET", "/api/v1/me", nil, ""), http.StatusUnauthorized)
	protected := f.request("GET", "/analytics?id=7", nil, "")
	requireStatus(t, protected, http.StatusSeeOther)
	if got := protected.Header().Get("Location"); got != "/auth/login?return_to=%2Fanalytics%3Fid%3D7" {
		t.Fatalf("unexpected login redirect %q", got)
	}

	callback, pending := f.begin(t, "/analytics?id=7")
	requireStatus(t, f.request("GET", callback+"&code=member", nil, ""), http.StatusBadRequest)
	complete := f.request("GET", callback+"&code=member", pending, "")
	requireStatus(t, complete, http.StatusSeeOther)
	if got := complete.Header().Get("Location"); got != "/analytics?id=7" {
		t.Fatalf("unexpected callback destination %q", got)
	}
	session := findCookie(t, complete, sessionCookie)
	if !validID(session.Value) || !session.Secure || !session.HttpOnly || session.Domain != "" ||
		session.Path != "/" || session.SameSite != http.SameSiteLaxMode {
		t.Fatal("session cookie must be an opaque, host-only, secure credential")
	}
	requireStatus(t, f.request("GET", callback+"&code=member", pending, ""), http.StatusBadRequest)
	me := f.request("GET", "/api/v1/me", session, "")
	requireStatus(t, me, http.StatusOK)
	var identity map[string]string
	if err := json.Unmarshal(me.Body.Bytes(), &identity); err != nil || identity["subject"] != "team-user" ||
		identity["issuer"] != f.issuer || len(identity) != 3 {
		t.Fatalf("invalid identity response: %v, %v", identity, err)
	}

	requireStatus(t, f.request("POST", "/auth/logout", session, "https://elsewhere.test"), http.StatusForbidden)
	logout := f.request("POST", "/auth/logout", session, fixtureOrigin)
	requireStatus(t, logout, http.StatusNoContent)
	if cookie := findCookie(t, logout, sessionCookie); cookie.MaxAge >= 0 {
		t.Fatal("logout did not expire cookie")
	}
	requireStatus(t, f.request("GET", "/api/v1/me", session, ""), http.StatusUnauthorized)
}

func TestCallbackRejectsInvalidIdentityAndReturnPaths(t *testing.T) {
	f := setupAuth(t)
	for _, tc := range []struct {
		code   string
		status int
	}{
		{"wrong-nonce", http.StatusUnauthorized},
		{"nonmember", http.StatusForbidden},
	} {
		callback, pending := f.begin(t, "/")
		requireStatus(t, f.request("GET", callback+"&code="+tc.code, pending, ""), tc.status)
	}
	callback, pending := f.begin(t, "//elsewhere.test/analytics")
	res := f.request("GET", callback+"&code=member", pending, "")
	requireStatus(t, res, http.StatusSeeOther)
	if res.Header().Get("Location") != "/" {
		t.Fatal("unsafe return path accepted")
	}
}

func TestSessionRefreshSerializesAndRechecksTeam(t *testing.T) {
	f := setupAuth(t)
	cookie := f.signedIn(t)
	var offset atomic.Int64
	f.app.now = func() time.Time { return time.Now().Add(time.Duration(offset.Load())) }
	offset.Store(int64(refreshLifetime + time.Second))

	const count = 12
	var wg sync.WaitGroup
	results := make(chan int, count)
	for range count {
		wg.Go(func() {
			results <- f.request("GET", "/api/v1/me", cookie, "").Code
		})
	}
	wg.Wait()
	close(results)
	for status := range results {
		if status != http.StatusOK {
			t.Fatalf("concurrent request returned %d", status)
		}
	}
	if calls := f.refresh.Load(); calls != 1 {
		t.Fatalf("expected one refresh, found %d", calls)
	}
	f.removed.Store(true)
	offset.Store(int64(2*refreshLifetime + 2*time.Second))
	requireStatus(t, f.request("GET", "/api/v1/me", cookie, ""), http.StatusUnauthorized)
	if f.redis.Exists(sessionKey(cookie.Value)) || f.refresh.Load() != 2 {
		t.Fatal("refresh did not use the rotated credential and revoke the session")
	}
}

func TestSessionExpiry(t *testing.T) {
	f := setupAuth(t)
	cookie := f.signedIn(t)
	f.redis.FastForward(idleLifetime + time.Second)
	requireStatus(t, f.request("GET", "/api/v1/me", cookie, ""), http.StatusUnauthorized)

	cookie = f.signedIn(t)
	f.app.now = func() time.Time { return time.Now().Add(absoluteLifetime + time.Second) }
	requireStatus(t, f.request("GET", "/api/v1/me", cookie, ""), http.StatusUnauthorized)
}
