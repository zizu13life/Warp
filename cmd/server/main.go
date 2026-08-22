package main

import (
	"context"
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/distributed-url-shortener/internal/config"
	"github.com/distributed-url-shortener/internal/handler"
	"github.com/distributed-url-shortener/internal/middleware"
	"github.com/distributed-url-shortener/internal/platform/geoip"
	"github.com/distributed-url-shortener/internal/repository/postgres"
	"github.com/distributed-url-shortener/internal/repository/redis"
	"github.com/distributed-url-shortener/internal/service"
	"github.com/go-chi/chi/v5"
	chiMiddleware "github.com/go-chi/chi/v5/middleware"
	"github.com/go-chi/cors"
)

type HealthResponse struct {
	Status      string    `json:"status"`
	Environment string    `json:"environment"`
	Timestamp   time.Time `json:"timestamp"`
}

func main() {
	cfg := config.Load()
	log.Printf("Starting Distributed URL Shortener in [%s] mode...", cfg.Server.Environment)

	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()

	// 1. Initialize PostgreSQL Pool
	dbPool, err := postgres.NewPool(ctx, &cfg.Database)
	if err != nil {
		log.Fatalf("Failed to initialize database pool: %v", err)
	}
	defer dbPool.Close()

	// 2. Initialize Redis Client
	redisClient := redis.NewClient(ctx, &cfg.Redis)
	defer func() {
		if redisClient != nil {
			_ = redisClient.Close()
		}
	}()

	// 3. Initialize Repositories
	linkRepo := postgres.NewLinkRepository(dbPool)
	clickRepo := postgres.NewClickRepository(dbPool)
	analyticsRepo := postgres.NewAnalyticsRepository(dbPool)
	domainRepo := postgres.NewDomainRepository(dbPool)
	cacheRepo := redis.NewCacheRepository(redisClient, cfg.Redis.CacheTTL, cfg.Redis.NegCacheTTL)

	// 4. Initialize Platform Components & Analytics Worker
	geoResolver := geoip.NewDefaultResolver()
	analyticsWorker := service.NewAnalyticsWorker(
		clickRepo,
		redisClient,
		geoResolver,
		10000,          // Queue buffer size
		100,            // Batch size
		2*time.Second,  // Flush interval
		4,              // Worker concurrency
	)
	analyticsWorker.Start(ctx)
	defer analyticsWorker.Stop()

	// 5. Initialize Core Services
	shortenerSvc := service.NewShortenerService(linkRepo, cacheRepo, cfg.Server.BaseURL)
	redirectSvc := service.NewRedirectService(linkRepo, cacheRepo)
	analyticsSvc := service.NewAnalyticsService(analyticsRepo, linkRepo)
	domainSvc := service.NewDomainService(domainRepo)

	// 6. Initialize Route Handlers
	linkHandler := handler.NewLinkHandler(shortenerSvc)
	analyticsHandler := handler.NewAnalyticsHandler(analyticsSvc)
	domainHandler := handler.NewDomainHandler(domainSvc)
	qrHandler := handler.NewQRHandler(shortenerSvc)
	redirectHandler := handler.NewRedirectHandler(redirectSvc, analyticsWorker)

	r := chi.NewRouter()

	// Base Middlewares
	r.Use(chiMiddleware.RequestID)
	r.Use(chiMiddleware.RealIP)
	r.Use(chiMiddleware.Logger)
	r.Use(chiMiddleware.Recoverer)
	r.Use(chiMiddleware.Timeout(60 * time.Second))

	// CORS Configuration
	r.Use(cors.Handler(cors.Options{
		AllowedOrigins:   []string{"https://*", "http://*"},
		AllowedMethods:   []string{"GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"},
		AllowedHeaders:   []string{"Accept", "Authorization", "Content-Type", "X-CSRF-Token", "X-API-Key"},
		ExposedHeaders:   []string{"Link", "X-RateLimit-Limit", "X-RateLimit-Remaining", "X-RateLimit-Reset"},
		AllowCredentials: true,
		MaxAge:           300,
	}))

	// Health check endpoint
	r.Get("/healthz", func(w http.ResponseWriter, r *http.Request) {
		resp := HealthResponse{
			Status:      "ok",
			Environment: cfg.Server.Environment,
			Timestamp:   time.Now().UTC(),
		}
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusOK)
		_ = json.NewEncoder(w).Encode(resp)
	})

	// Rate Limiters
	// Redirect hot-path: generous limit (600 req/min per IP)
	redirectRL := middleware.NewRateLimiter(redisClient, 600, time.Minute, middleware.IPKeyFunc)
	// Management API: conservative limit (60 req/min per IP)
	managementRL := middleware.NewRateLimiter(redisClient, 60, time.Minute, middleware.IPKeyFunc)

	// Register Management API routes
	r.Group(func(r chi.Router) {
		r.Use(managementRL.Handler)
		linkHandler.RegisterRoutes(r)
		analyticsHandler.RegisterRoutes(r)
		domainHandler.RegisterRoutes(r)
		qrHandler.RegisterRoutes(r)
	})

	// Register Hot-Path Public Redirect route (mounted last to avoid route shadow)
	r.Group(func(r chi.Router) {
		r.Use(redirectRL.Handler)
		redirectHandler.RegisterRoutes(r)
	})

	serverAddr := fmt.Sprintf("%s:%s", cfg.Server.Host, cfg.Server.Port)
	srv := &http.Server{
		Addr:         serverAddr,
		Handler:      r,
		ReadTimeout:  10 * time.Second,
		WriteTimeout: 10 * time.Second,
		IdleTimeout:  120 * time.Second,
	}

	// Server run context
	serverErrors := make(chan error, 1)
	go func() {
		log.Printf("Server listening on %s (Base URL: %s)", serverAddr, cfg.Server.BaseURL)
		serverErrors <- srv.ListenAndServe()
	}()

	// Graceful shutdown listener
	shutdown := make(chan os.Signal, 1)
	signal.Notify(shutdown, os.Interrupt, syscall.SIGTERM)

	select {
	case err := <-serverErrors:
		log.Fatalf("Error starting server: %v", err)
	case sig := <-shutdown:
		log.Printf("Received signal %v. Initiating graceful shutdown...", sig)
		shutdownCtx, shutdownCancel := context.WithTimeout(context.Background(), 10*time.Second)
		defer shutdownCancel()

		if err := srv.Shutdown(shutdownCtx); err != nil {
			_ = srv.Close()
			log.Fatalf("Could not stop server gracefully: %v", err)
		}
		log.Println("Server stopped cleanly.")
	}
}
