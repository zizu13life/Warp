package handler

import (
	"errors"
	"net"
	"net/http"
	"net/url"
	"time"

	"github.com/distributed-url-shortener/internal/domain"
	"github.com/distributed-url-shortener/internal/middleware"
	"github.com/distributed-url-shortener/internal/service"
	"github.com/go-chi/chi/v5"
	chimid "github.com/go-chi/chi/v5/middleware"
)

type RedirectHandler struct {
	redirectSvc     *service.RedirectService
	analyticsWorker *service.AnalyticsWorker
	unlock          UnlockSessions
	baseURL         string
}

func NewRedirectHandler(redirectSvc *service.RedirectService, analyticsWorker *service.AnalyticsWorker, unlock UnlockSessions, baseURL string) *RedirectHandler {
	return &RedirectHandler{
		redirectSvc:     redirectSvc,
		analyticsWorker: analyticsWorker,
		unlock:          unlock,
		baseURL:         baseURL,
	}
}

func (h *RedirectHandler) RegisterRoutes(r chi.Router) {
	r.Get("/{code}", h.Redirect)
}

// forwardQueryParams merges query params from incoming request into the target destination URL.
func forwardQueryParams(targetURL string, reqQuery url.Values) string {
	if len(reqQuery) == 0 {
		return targetURL
	}
	parsed, err := url.Parse(targetURL)
	if err != nil {
		return targetURL
	}
	q := parsed.Query()
	for k, v := range reqQuery {
		if !q.Has(k) {
			for _, val := range v {
				q.Add(k, val)
			}
		}
	}
	parsed.RawQuery = q.Encode()
	return parsed.String()
}

// Redirect handles the public fast redirect path (Cache-First + Async Analytics + Social Crawler Interception + UTM Forwarding).
func (h *RedirectHandler) Redirect(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	code := chi.URLParam(r, "code")
	if code == "" || code == "favicon.ico" || code == "robots.txt" {
		http.NotFound(w, r)
		return
	}

	link, err := h.redirectSvc.ResolveRedirect(r.Context(), nil, code)
	if err != nil {
		if errors.Is(err, domain.ErrLinkNotFound) {
			http.Error(w, "Short link not found", http.StatusNotFound)
			return
		}
		if errors.Is(err, domain.ErrLinkExpired) {
			http.Error(w, "This short link has expired", http.StatusGone)
			return
		}
		if errors.Is(err, domain.ErrLinkInactive) {
			http.Error(w, "This short link is currently deactivated", http.StatusForbidden)
			return
		}
		http.Error(w, "Internal server error", http.StatusInternalServerError)
		return
	}

	if link.IsPasswordProtected && !h.unlock.valid(r, link, time.Now()) {
		challenge := url.URL{Path: "/unlock/" + code, RawQuery: r.URL.RawQuery}
		http.Redirect(w, r, challenge.String(), http.StatusFound)
		return
	}

	if middleware.IsSocialCrawler(r) && !link.IsPasswordProtected {
		service.RenderOGCard(w, link, h.baseURL+"/"+code)
		return
	}

	// Evaluate geo/device targeting rules — O(n) where n is small rule count
	targetURL := link.OriginalURL
	if matched := service.EvaluateTargetingRules(link.TargetingRules, r); matched != "" {
		targetURL = matched
	}

	// Forward query parameters to destination URL
	finalURL := forwardQueryParams(targetURL, r.URL.Query())

	// Non-blocking async click dispatch: 0ms overhead on redirect response!
	if h.analyticsWorker != nil {
		ip, _, err := net.SplitHostPort(r.RemoteAddr)
		if err != nil {
			ip = r.RemoteAddr
		}

		q := r.URL.Query()
		h.analyticsWorker.Enqueue(domain.ClickEvent{
			LinkID:      link.ID,
			ClickedAt:   time.Now().UTC(),
			IP:          ip,
			UserAgent:   r.UserAgent(),
			Referrer:    r.Referer(),
			UTMSource:   q.Get("utm_source"),
			UTMMedium:   q.Get("utm_medium"),
			UTMCampaign: q.Get("utm_campaign"),
			UTMTerm:     q.Get("utm_term"),
			UTMContent:  q.Get("utm_content"),
		})
	}

	w.Header().Set("X-Request-Id", chimid.GetReqID(r.Context()))
	http.Redirect(w, r, finalURL, http.StatusFound)
}
