package handler

import (
	"errors"
	"net/http"
	"strconv"

	"github.com/distributed-url-shortener/internal/domain"
	"github.com/distributed-url-shortener/internal/service"
	"github.com/go-chi/chi/v5"
)

type AnalyticsHandler struct {
	analyticsSvc *service.AnalyticsService
}

func NewAnalyticsHandler(analyticsSvc *service.AnalyticsService) *AnalyticsHandler {
	return &AnalyticsHandler{analyticsSvc: analyticsSvc}
}

func (h *AnalyticsHandler) RegisterRoutes(r chi.Router) {
	r.Get("/api/v1/links/{id}/analytics", h.GetLinkAnalytics)
}

// GetLinkAnalytics handles GET /api/v1/links/{id}/analytics?period=7
func (h *AnalyticsHandler) GetLinkAnalytics(w http.ResponseWriter, r *http.Request) {
	idStr := chi.URLParam(r, "id")
	id, err := strconv.ParseInt(idStr, 10, 64)
	if err != nil {
		respondJSON(w, http.StatusBadRequest, map[string]string{"error": "Invalid link ID"})
		return
	}

	period, _ := strconv.Atoi(r.URL.Query().Get("period"))
	if period <= 0 {
		period = 7
	}

	summary, err := h.analyticsSvc.GetLinkAnalytics(r.Context(), id, period)
	if err != nil {
		if errors.Is(err, domain.ErrLinkNotFound) {
			respondJSON(w, http.StatusNotFound, map[string]string{"error": "Link not found"})
			return
		}
		respondJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}

	respondJSON(w, http.StatusOK, summary)
}
