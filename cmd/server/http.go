package main

import (
	"context"
	"fmt"
	"log"
	"net"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"
	chiMiddleware "github.com/go-chi/chi/v5/middleware"
)

func validHTTPSOrigin(raw string) bool {
	u, err := url.Parse(raw)
	return err == nil && u.Scheme == "https" && u.Hostname() != "" && u.User == nil &&
		u.Path == "" && u.RawQuery == "" && !u.ForceQuery && u.Fragment == "" && u.String() == raw
}

func shortLinkOrigins(base, extra string, split bool) (map[string]string, error) {
	origins := make(map[string]string)
	for _, raw := range append([]string{base}, strings.Split(extra, ",")...) {
		if raw == "" {
			continue
		}
		u, err := url.Parse(raw)
		if err != nil || u.Hostname() == "" || (split && !validHTTPSOrigin(raw)) {
			return nil, fmt.Errorf("invalid short-link origin %q", raw)
		}
		origins[strings.ToLower(u.Host)] = strings.TrimRight(raw, "/")
	}
	if split && !validHTTPSOrigin(base) {
		return nil, fmt.Errorf("BASE_URL must be an HTTPS origin in split mode")
	}
	return origins, nil
}

func onlyLinkHosts(origins map[string]string) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			w.Header().Set("Cache-Control", "no-store")
			if r.URL.Path != "/healthz" && r.URL.Path != "/readyz" {
				if _, ok := origins[strings.ToLower(r.Host)]; !ok {
					http.NotFound(w, r)
					return
				}
			}
			next.ServeHTTP(w, r)
		})
	}
}

func dashboardAlias(primary, alias string, linkOrigins map[string]string) (func(http.Handler) http.Handler, error) {
	if !validHTTPSOrigin(alias) {
		return nil, fmt.Errorf("DASHBOARD_ALIAS_URL must be an HTTPS origin")
	}
	aliasURL, _ := url.Parse(alias)
	primaryURL, _ := url.Parse(primary)
	aliasHost := strings.ToLower(aliasURL.Host)
	if strings.EqualFold(aliasURL.Host, primaryURL.Host) || linkOrigins[aliasHost] != "" {
		return nil, fmt.Errorf("DASHBOARD_ALIAS_URL must use a separate dashboard hostname")
	}
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			if !strings.EqualFold(r.Host, aliasHost) {
				next.ServeHTTP(w, r)
				return
			}
			w.Header().Set("Cache-Control", "no-store")
			if r.Method != http.MethodGet && r.Method != http.MethodHead {
				w.Header().Set("Allow", "GET, HEAD")
				http.Error(w, "Use the primary dashboard for writes", http.StatusMethodNotAllowed)
				return
			}
			w.Header().Set("Location", primary+r.URL.RequestURI())
			w.WriteHeader(http.StatusPermanentRedirect)
		})
	}, nil
}

func sameOriginWrites(origin string) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			w.Header().Set("Cache-Control", "no-store")
			switch r.Method {
			case http.MethodGet, http.MethodHead, http.MethodOptions:
			default:
				if r.Header.Get("Origin") != origin {
					http.Error(w, "Invalid request origin", http.StatusForbidden)
					return
				}
			}
			next.ServeHTTP(w, r)
		})
	}
}

type webFiles struct {
	root string
}

func newWeb(root string) (webFiles, error) {
	if _, err := os.Stat(filepath.Join(root, "index.html")); err != nil {
		return webFiles{}, fmt.Errorf("read web build: %w", err)
	}
	return webFiles{root: root}, nil
}

func (w webFiles) index(rw http.ResponseWriter, r *http.Request) {
	rw.Header().Set("Cache-Control", "no-store")
	http.ServeFile(rw, r, filepath.Join(w.root, "index.html"))
}

func (w webFiles) assets(r chi.Router) {
	assets := http.StripPrefix("/assets/", http.FileServer(http.Dir(filepath.Join(w.root, "assets"))))
	r.Get("/assets/*", assets.ServeHTTP)
	for _, name := range []string{"favicon.svg", "icons.svg"} {
		r.Get("/"+name, func(rw http.ResponseWriter, req *http.Request) {
			http.ServeFile(rw, req, filepath.Join(w.root, name))
		})
	}
}

func newRouter() *chi.Mux {
	r := chi.NewRouter()
	r.Use(chiMiddleware.RequestID, chiMiddleware.Recoverer, chiMiddleware.Timeout(30*time.Second))
	return r
}

func newServer(address string, handler http.Handler) *http.Server {
	return &http.Server{
		Addr: address, Handler: handler, ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout: 10 * time.Second, WriteTimeout: 35 * time.Second, IdleTimeout: 120 * time.Second,
	}
}

func shutdownServers(servers []*http.Server) {
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	for _, srv := range servers {
		if err := srv.Shutdown(ctx); err != nil {
			log.Printf("Graceful shutdown: %v", err)
			_ = srv.Close()
		}
	}
}

// rateKey uses the immediate peer. The public edge can add per-client limits
// without asking FFASTLINK to trust Internet-supplied forwarding headers.
func rateKey(scope string) func(*http.Request) string {
	return func(r *http.Request) string {
		host, _, err := net.SplitHostPort(r.RemoteAddr)
		if err != nil {
			host = r.RemoteAddr
		}
		return "rl:" + scope + ":" + host
	}
}
