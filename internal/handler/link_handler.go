package handler

import (
	"encoding/csv"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/distributed-url-shortener/internal/domain"
	"github.com/distributed-url-shortener/internal/service"
	"github.com/go-chi/chi/v5"
)

type LinkHandler struct {
	shortener *service.ShortenerService
}

func NewLinkHandler(shortener *service.ShortenerService) *LinkHandler {
	return &LinkHandler{shortener: shortener}
}

func (h *LinkHandler) RegisterRoutes(r chi.Router) {
	r.Route("/api/v1/links", func(r chi.Router) {
		r.Post("/", h.CreateLink)
		r.Post("/bulk", h.BulkCreateLinks)
		r.Get("/export", h.ExportLinksCSV)
		r.Get("/", h.ListLinks)
		r.Get("/{id}", h.GetLink)
		r.Patch("/{id}", h.UpdateLink)
		r.Delete("/{id}", h.DeleteLink)
		r.Post("/unlock/{code}", h.UnlockLink)
	})
}

// CreateLink creates a new short link.
func (h *LinkHandler) CreateLink(w http.ResponseWriter, r *http.Request) {
	var req domain.CreateLinkRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		respondJSON(w, http.StatusBadRequest, map[string]string{"error": "Invalid request body format"})
		return
	}

	link, err := h.shortener.CreateLink(r.Context(), &req)
	if err != nil {
		if errors.Is(err, domain.ErrInvalidURL) || errors.Is(err, domain.ErrInvalidSlug) {
			respondJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
			return
		}
		if errors.Is(err, domain.ErrSlugAlreadyExists) {
			respondJSON(w, http.StatusConflict, map[string]string{"error": "The specified custom slug is already taken"})
			return
		}
		respondJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}

	respondJSON(w, http.StatusCreated, link)
}

// BulkCreateLinks creates up to 100 links in one atomic transaction.
func (h *LinkHandler) BulkCreateLinks(w http.ResponseWriter, r *http.Request) {
	var req domain.BulkCreateLinkRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		respondJSON(w, http.StatusBadRequest, map[string]string{"error": "Invalid request body format"})
		return
	}

	links, err := h.shortener.BulkCreateLinks(r.Context(), req.Links)
	if err != nil {
		if errors.Is(err, domain.ErrBulkLimitExceeded) || errors.Is(err, domain.ErrInvalidURL) {
			respondJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
			return
		}
		if errors.Is(err, domain.ErrSlugAlreadyExists) {
			respondJSON(w, http.StatusConflict, map[string]string{"error": "One or more custom slugs are already taken"})
			return
		}
		respondJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}

	respondJSON(w, http.StatusCreated, domain.BulkCreateLinkResponse{Links: links})
}

// ExportLinksCSV streams all matching links as a downloadable CSV.
func (h *LinkHandler) ExportLinksCSV(w http.ResponseWriter, r *http.Request) {
	tag := r.URL.Query().Get("tag")
	search := r.URL.Query().Get("search")

	links, _, err := h.shortener.ListLinks(r.Context(), nil, tag, search, 1, 5000)
	if err != nil {
		respondJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}

	w.Header().Set("Content-Type", "text/csv")
	w.Header().Set("Content-Disposition", "attachment; filename=\"warp-links-export.csv\"")

	writer := csv.NewWriter(w)
	defer writer.Flush()

	_ = writer.Write([]string{
		"ID", "Short Code", "Short URL", "Destination URL", "Title",
		"Clicks", "Password Protected", "Expired Fallback URL", "Tags", "Created At",
	})

	for _, l := range links {
		title := ""
		if l.Title != nil {
			title = *l.Title
		}
		expiredURL := ""
		if l.ExpiredURL != nil {
			expiredURL = *l.ExpiredURL
		}
		tagsStr := strings.Join(l.Tags, "; ")

		_ = writer.Write([]string{
			strconv.FormatInt(l.ID, 10),
			l.ShortCode,
			l.ShortURL,
			l.OriginalURL,
			title,
			strconv.FormatInt(l.ClicksCount, 10),
			strconv.FormatBool(l.IsPasswordProtected),
			expiredURL,
			tagsStr,
			l.CreatedAt.Format(time.RFC3339),
		})
	}
}

// UnlockLink verifies password for a protected link and sets 24h unlock cookie.
func (h *LinkHandler) UnlockLink(w http.ResponseWriter, r *http.Request) {
	code := chi.URLParam(r, "code")
	var req domain.UnlockLinkRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		respondJSON(w, http.StatusBadRequest, map[string]string{"error": "Invalid request format"})
		return
	}

	link, err := h.shortener.ResolveLink(r.Context(), nil, code)
	if err != nil {
		if errors.Is(err, domain.ErrLinkNotFound) {
			respondJSON(w, http.StatusNotFound, map[string]string{"error": "Link not found"})
			return
		}
		if errors.Is(err, domain.ErrLinkExpired) {
			respondJSON(w, http.StatusGone, map[string]string{"error": "Link has expired"})
			return
		}
		respondJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}

	if !link.IsPasswordProtected || link.PasswordHash == nil {
		respondJSON(w, http.StatusOK, map[string]string{"destination_url": link.OriginalURL})
		return
	}

	if !h.shortener.VerifyPassword(*link.PasswordHash, req.Password) {
		respondJSON(w, http.StatusUnauthorized, map[string]string{"error": "Incorrect password"})
		return
	}

	http.SetCookie(w, &http.Cookie{
		Name:     fmt.Sprintf("warp_unlock_%d", link.ID),
		Value:    "unlocked",
		Path:     "/",
		MaxAge:   86400,
		HttpOnly: true,
		SameSite: http.SameSiteLaxMode,
	})

	respondJSON(w, http.StatusOK, map[string]string{
		"destination_url": link.OriginalURL,
	})
}

// ListLinks returns paginated links with tag and search filtering.
func (h *LinkHandler) ListLinks(w http.ResponseWriter, r *http.Request) {
	page, _ := strconv.Atoi(r.URL.Query().Get("page"))
	limit, _ := strconv.Atoi(r.URL.Query().Get("limit"))
	tag := r.URL.Query().Get("tag")
	search := r.URL.Query().Get("search")

	links, total, err := h.shortener.ListLinks(r.Context(), nil, tag, search, page, limit)
	if err != nil {
		respondJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}

	respondJSON(w, http.StatusOK, map[string]interface{}{
		"data":  links,
		"total": total,
		"page":  page,
		"limit": limit,
	})
}

// GetLink returns a link by ID.
func (h *LinkHandler) GetLink(w http.ResponseWriter, r *http.Request) {
	idStr := chi.URLParam(r, "id")
	id, err := strconv.ParseInt(idStr, 10, 64)
	if err != nil {
		respondJSON(w, http.StatusBadRequest, map[string]string{"error": "Invalid link ID"})
		return
	}

	link, err := h.shortener.GetLink(r.Context(), id)
	if err != nil {
		if errors.Is(err, domain.ErrLinkNotFound) {
			respondJSON(w, http.StatusNotFound, map[string]string{"error": "Link not found"})
			return
		}
		respondJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}

	respondJSON(w, http.StatusOK, link)
}

// UpdateLink updates a link.
func (h *LinkHandler) UpdateLink(w http.ResponseWriter, r *http.Request) {
	idStr := chi.URLParam(r, "id")
	id, err := strconv.ParseInt(idStr, 10, 64)
	if err != nil {
		respondJSON(w, http.StatusBadRequest, map[string]string{"error": "Invalid link ID"})
		return
	}

	var req domain.UpdateLinkRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		respondJSON(w, http.StatusBadRequest, map[string]string{"error": "Invalid request body format"})
		return
	}

	link, err := h.shortener.UpdateLink(r.Context(), id, &req)
	if err != nil {
		if errors.Is(err, domain.ErrLinkNotFound) {
			respondJSON(w, http.StatusNotFound, map[string]string{"error": "Link not found"})
			return
		}
		if errors.Is(err, domain.ErrInvalidURL) {
			respondJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
			return
		}
		respondJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}

	respondJSON(w, http.StatusOK, link)
}

// DeleteLink removes a link.
func (h *LinkHandler) DeleteLink(w http.ResponseWriter, r *http.Request) {
	idStr := chi.URLParam(r, "id")
	id, err := strconv.ParseInt(idStr, 10, 64)
	if err != nil {
		respondJSON(w, http.StatusBadRequest, map[string]string{"error": "Invalid link ID"})
		return
	}

	if err := h.shortener.DeleteLink(r.Context(), id); err != nil {
		if errors.Is(err, domain.ErrLinkNotFound) {
			respondJSON(w, http.StatusNotFound, map[string]string{"error": "Link not found"})
			return
		}
		respondJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}

	w.WriteHeader(http.StatusNoContent)
}

func respondJSON(w http.ResponseWriter, statusCode int, data interface{}) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(statusCode)
	_ = json.NewEncoder(w).Encode(data)
}
