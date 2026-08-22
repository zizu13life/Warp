package handler

import (
	"errors"
	"net/http"

	"github.com/distributed-url-shortener/internal/domain"
	"github.com/distributed-url-shortener/internal/service"
	"github.com/go-chi/chi/v5"
)

type RedirectHandler struct {
	redirectSvc *service.RedirectService
	shortener   *service.ShortenerService
}

func NewRedirectHandler(redirectSvc *service.RedirectService, shortener *service.ShortenerService) *RedirectHandler {
	return &RedirectHandler{
		redirectSvc: redirectSvc,
		shortener:   shortener,
	}
}

func (h *RedirectHandler) RegisterRoutes(r chi.Router) {
	r.Get("/{code}", h.Redirect)
}

// Redirect handles the public fast redirect path (Cache-First + Resilience).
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

	// Click increment for baseline (will be migrated to async channel/worker pool in Stage 04)
	if h.shortener != nil {
		_ = h.shortener.IncrementClicks(r.Context(), link.ID)
	}

	// Set Cache-Control and perform low-latency redirect
	w.Header().Set("Cache-Control", "private, max-age=90")
	http.Redirect(w, r, link.OriginalURL, http.StatusFound)
}
