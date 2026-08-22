package handler

import (
	"errors"
	"fmt"
	"net/http"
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
}

func NewRedirectHandler(redirectSvc *service.RedirectService, analyticsWorker *service.AnalyticsWorker) *RedirectHandler {
	return &RedirectHandler{
		redirectSvc:     redirectSvc,
		analyticsWorker: analyticsWorker,
	}
}

func (h *RedirectHandler) RegisterRoutes(r chi.Router) {
	r.Get("/{code}", h.Redirect)
}

// Redirect handles the public fast redirect path (Cache-First + Async Analytics + Social Crawler Interception).
func (h *RedirectHandler) Redirect(w http.ResponseWriter, r *http.Request) {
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

	// Intercept Social Crawlers (Twitter, Slack, Facebook, Discord, etc.)
	// Crawlers receive custom HTML with dynamic OpenGraph & Twitter Card tags
	if middleware.IsSocialCrawler(r) {
		fullShortURL := fmt.Sprintf("http://%s/%s", r.Host, code)
		service.RenderOGCard(w, link, fullShortURL)
		return
	}

	// If link is password protected, check for 24h unlock cookie
	if link.IsPasswordProtected {
		cookieName := fmt.Sprintf("warp_unlock_%d", link.ID)
		cookie, err := r.Cookie(cookieName)
		if err != nil || cookie.Value != "unlocked" {
			http.Redirect(w, r, fmt.Sprintf("/unlock/%s", code), http.StatusFound)
			return
		}
	}

	// Evaluate geo/device targeting rules — O(n) where n is small rule count
	finalURL := link.OriginalURL
	if matched := service.EvaluateTargetingRules(link.TargetingRules, r); matched != "" {
		finalURL = matched
	}

	// Non-blocking async click dispatch: 0ms overhead on redirect response!
	if h.analyticsWorker != nil {
		ip := r.RemoteAddr
		if realIP := r.Header.Get("X-Forwarded-For"); realIP != "" {
			ip = realIP
		} else if realIP = r.Header.Get("X-Real-IP"); realIP != "" {
			ip = realIP
		}

		h.analyticsWorker.Enqueue(domain.ClickEvent{
			LinkID:    link.ID,
			ClickedAt: time.Now().UTC(),
			IP:        ip,
			UserAgent: r.UserAgent(),
			Referrer:  r.Referer(),
		})
	}

	// Set Cache-Control and issue fast HTTP 302 Found redirect
	w.Header().Set("Cache-Control", "private, max-age=90")
	w.Header().Set("X-Request-Id", chimid.GetReqID(r.Context()))
	http.Redirect(w, r, finalURL, http.StatusFound)
}
