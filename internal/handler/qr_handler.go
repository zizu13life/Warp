package handler

import (
	"errors"
	"fmt"
	"net/http"
	"strconv"

	"github.com/distributed-url-shortener/internal/domain"
	"github.com/distributed-url-shortener/internal/service"
	"github.com/go-chi/chi/v5"
	qrcode "github.com/skip2/go-qrcode"
)

type QRHandler struct {
	shortenerSvc *service.ShortenerService
}

func NewQRHandler(shortenerSvc *service.ShortenerService) *QRHandler {
	return &QRHandler{shortenerSvc: shortenerSvc}
}

func (h *QRHandler) RegisterRoutes(r chi.Router) {
	r.Get("/api/v1/links/{id}/qr", h.GenerateQR)
}

// GenerateQR handles GET /api/v1/links/{id}/qr?size=256&format=png
// Returns a PNG QR code image for the short URL.
func (h *QRHandler) GenerateQR(w http.ResponseWriter, r *http.Request) {
	idStr := chi.URLParam(r, "id")
	id, err := strconv.ParseInt(idStr, 10, 64)
	if err != nil {
		respondJSON(w, http.StatusBadRequest, map[string]string{"error": "Invalid link ID"})
		return
	}

	// Parse optional size parameter (default 256, clamped 64-1024)
	size := 256
	if sizeStr := r.URL.Query().Get("size"); sizeStr != "" {
		if parsed, err := strconv.Atoi(sizeStr); err == nil {
			size = clampInt(parsed, 64, 1024)
		}
	}

	link, err := h.shortenerSvc.GetLink(r.Context(), id)
	if err != nil {
		if errors.Is(err, domain.ErrLinkNotFound) {
			respondJSON(w, http.StatusNotFound, map[string]string{"error": "Link not found"})
			return
		}
		respondJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}

	// Generate QR code as PNG bytes
	png, err := qrcode.Encode(link.ShortURL, qrcode.High, size)
	if err != nil {
		respondJSON(w, http.StatusInternalServerError, map[string]string{"error": fmt.Sprintf("failed to generate QR code: %v", err)})
		return
	}

	w.Header().Set("Content-Type", "image/png")
	w.Header().Set("Content-Disposition", fmt.Sprintf(`inline; filename="qr-%s.png"`, link.ShortCode))
	w.Header().Set("Cache-Control", "public, max-age=86400") // Cache QR for 24h
	w.WriteHeader(http.StatusOK)
	_, _ = w.Write(png)
}

func clampInt(v, min, max int) int {
	if v < min {
		return min
	}
	if v > max {
		return max
	}
	return v
}
