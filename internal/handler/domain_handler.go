package handler

import (
	"encoding/json"
	"errors"
	"net/http"
	"strconv"

	"github.com/distributed-url-shortener/internal/domain"
	"github.com/distributed-url-shortener/internal/service"
	"github.com/go-chi/chi/v5"
)

type DomainHandler struct {
	domainSvc *service.DomainService
}

func NewDomainHandler(domainSvc *service.DomainService) *DomainHandler {
	return &DomainHandler{domainSvc: domainSvc}
}

func (h *DomainHandler) RegisterRoutes(r chi.Router) {
	r.Route("/api/v1/domains", func(r chi.Router) {
		r.Post("/", h.CreateDomain)
		r.Get("/", h.ListDomains)
		r.Post("/{id}/verify", h.VerifyDomain)
		r.Delete("/{id}", h.DeleteDomain)
	})
}

// CreateDomain registers a new custom domain.
func (h *DomainHandler) CreateDomain(w http.ResponseWriter, r *http.Request) {
	var req domain.CreateDomainRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		respondJSON(w, http.StatusBadRequest, map[string]string{"error": "Invalid request body"})
		return
	}

	d, err := h.domainSvc.RegisterDomain(r.Context(), &req)
	if err != nil {
		if errors.Is(err, domain.ErrDomainAlreadyExists) {
			respondJSON(w, http.StatusConflict, map[string]string{"error": "Domain already registered"})
			return
		}
		respondJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}

	respondJSON(w, http.StatusCreated, map[string]interface{}{
		"domain": d,
		"dns_instructions": map[string]string{
			"type":  "TXT",
			"name":  "_shortpulse-verify." + d.Domain,
			"value": d.VerificationToken,
			"note":  "Add this TXT record to your DNS provider, then call POST /api/v1/domains/{id}/verify",
		},
	})
}

// ListDomains returns all registered domains.
func (h *DomainHandler) ListDomains(w http.ResponseWriter, r *http.Request) {
	domains, err := h.domainSvc.ListDomains(r.Context())
	if err != nil {
		respondJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	respondJSON(w, http.StatusOK, map[string]interface{}{"data": domains})
}

// VerifyDomain triggers DNS TXT record verification.
func (h *DomainHandler) VerifyDomain(w http.ResponseWriter, r *http.Request) {
	id, err := strconv.ParseInt(chi.URLParam(r, "id"), 10, 64)
	if err != nil {
		respondJSON(w, http.StatusBadRequest, map[string]string{"error": "Invalid domain ID"})
		return
	}

	d, err := h.domainSvc.VerifyDomain(r.Context(), id)
	if err != nil {
		if errors.Is(err, domain.ErrDomainNotFound) {
			respondJSON(w, http.StatusNotFound, map[string]string{"error": "Domain not found"})
			return
		}
		respondJSON(w, http.StatusUnprocessableEntity, map[string]string{"error": err.Error()})
		return
	}

	respondJSON(w, http.StatusOK, d)
}

// DeleteDomain removes a custom domain.
func (h *DomainHandler) DeleteDomain(w http.ResponseWriter, r *http.Request) {
	id, err := strconv.ParseInt(chi.URLParam(r, "id"), 10, 64)
	if err != nil {
		respondJSON(w, http.StatusBadRequest, map[string]string{"error": "Invalid domain ID"})
		return
	}

	if err := h.domainSvc.DeleteDomain(r.Context(), id); err != nil {
		if errors.Is(err, domain.ErrDomainNotFound) {
			respondJSON(w, http.StatusNotFound, map[string]string{"error": "Domain not found"})
			return
		}
		respondJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}

	w.WriteHeader(http.StatusNoContent)
}
