package main

import (
	"context"
	"crypto/rand"
	"encoding/json"
	"errors"
	"log"
	"net"
	"net/http"
	"net/url"
	"os"
	"os/signal"
	"strings"
	"syscall"
	"time"

	"github.com/distributed-url-shortener/internal/config"
	"github.com/distributed-url-shortener/internal/dashboardauth"
	"github.com/distributed-url-shortener/internal/handler"
	"github.com/distributed-url-shortener/internal/middleware"
	"github.com/distributed-url-shortener/internal/platform/geoip"
	"github.com/distributed-url-shortener/internal/repository/postgres"
	"github.com/distributed-url-shortener/internal/repository/redis"
	"github.com/distributed-url-shortener/internal/service"
	"github.com/distributed-url-shortener/migrations"
	"github.com/go-chi/chi/v5"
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
	if len(os.Args) == 2 && os.Args[1] == "migrate" {
		migrationCtx, stop := context.WithTimeout(ctx, 2*time.Minute)
		defer stop()
		if err := migrations.Apply(migrationCtx, dbPool); err != nil {
			log.Fatalf("Migration failed: %v", err)
		}
		log.Print("Database migrations are current")
		return
	}
	if len(os.Args) > 1 {
		log.Fatal("Usage: server [migrate]")
	}
	split := cfg.Server.PublicPort != ""
	origins, err := shortLinkOrigins(cfg.Server.BaseURL, cfg.Server.LinkOrigins, split)
	if err != nil {
		log.Fatal(err)
	}
	if split && (cfg.Server.WebRoot == "" || !validHTTPSOrigin(cfg.Server.DashboardURL) ||
		cfg.Server.Port == cfg.Server.PublicPort || len(cfg.Server.UnlockSecret) < 32) {
		log.Fatal("Split mode requires WEB_ROOT, HTTPS DASHBOARD_URL, separate listener ports, and a 32-byte UNLOCK_SECRET")
	}
	key := []byte(cfg.Server.UnlockSecret)
	if len(key) == 0 {
		key = make([]byte, 32)
		if _, err := rand.Read(key); err != nil {
			log.Fatal(err)
		}
	}
	unlock := handler.UnlockSessions{Key: key, Secure: split}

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
		10000,         // Queue buffer size
		100,           // Batch size
		2*time.Second, // Flush interval
		4,             // Worker concurrency
	)
	analyticsWorker.Start(ctx)
	defer analyticsWorker.Stop()

	// 5. Initialize Core Services
	shortenerSvc := service.NewShortenerService(linkRepo, cacheRepo, cfg.Server.BaseURL)
	redirectSvc := service.NewRedirectService(linkRepo, cacheRepo)
	analyticsSvc := service.NewAnalyticsService(analyticsRepo, linkRepo)
	domainSvc := service.NewDomainService(domainRepo)

	// 6. Initialize Route Handlers
	linkHandler := handler.NewLinkHandler(shortenerSvc, unlock)
	analyticsHandler := handler.NewAnalyticsHandler(analyticsSvc)
	domainHandler := handler.NewDomainHandler(domainSvc)
	qrHandler := handler.NewQRHandler(shortenerSvc, origins)
	redirectHandler := handler.NewRedirectHandler(redirectSvc, analyticsWorker, unlock, cfg.Server.BaseURL)

	dashboard := newRouter()
	visitor := dashboard
	var auth *dashboardauth.Auth
	if split {
		visitor = newRouter()
		visitor.Use(onlyLinkHosts(origins))
		dashboardOrigin, _ := url.Parse(cfg.Server.DashboardURL)
		if cfg.Server.DashboardAliasURL != "" {
			alias, err := dashboardAlias(cfg.Server.DashboardURL, cfg.Server.DashboardAliasURL, origins)
			if err != nil {
				log.Fatal(err)
			}
			dashboard.Use(alias)
		}
		dashboard.Use(onlyLinkHosts(map[string]string{strings.ToLower(dashboardOrigin.Host): cfg.Server.DashboardURL}))
		auth, err = dashboardauth.New(redisClient, dashboardauth.Config{
			Issuer: cfg.OIDC.Issuer, ClientID: cfg.OIDC.ClientID,
			ClientSecret: cfg.OIDC.ClientSecret, Group: cfg.OIDC.Group,
			DashboardURL: cfg.Server.DashboardURL,
		})
		if err != nil {
			log.Fatal(err)
		}
		auth.Register(dashboard, sameOriginWrites(cfg.Server.DashboardURL))
	} else {
		dashboard.Use(cors.Handler(cors.Options{
			AllowedOrigins:   []string{"http://localhost:5173", "http://127.0.0.1:5173"},
			AllowedMethods:   []string{"GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"},
			AllowedHeaders:   []string{"Accept", "Content-Type"},
			AllowCredentials: true,
		}))
	}
	health := func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(HealthResponse{
			Status: "ok", Environment: cfg.Server.Environment, Timestamp: time.Now().UTC(),
		})
	}
	ready := func(w http.ResponseWriter, r *http.Request) {
		probe, cancel := context.WithTimeout(r.Context(), 2*time.Second)
		defer cancel()
		if dbPool.Ping(probe) != nil || redisClient.Ping(probe).Err() != nil {
			http.Error(w, "Dependencies unavailable", http.StatusServiceUnavailable)
			return
		}
		health(w, r)
	}
	visitor.Get("/healthz", health)
	visitor.Get("/readyz", ready)
	if split {
		dashboard.Get("/healthz", health)
	}

	managementRL := middleware.NewRateLimiter(redisClient, 60, time.Minute, rateKey("management"))
	dashboard.Group(func(r chi.Router) {
		if auth != nil {
			r.Use(auth.Require(true), sameOriginWrites(cfg.Server.DashboardURL))
		}
		r.Use(managementRL.Handler)
		if auth != nil {
			r.Get("/api/v1/me", auth.Me)
		}
		linkHandler.RegisterRoutes(r)
		analyticsHandler.RegisterRoutes(r)
		if !split {
			domainHandler.RegisterRoutes(r)
		}
		qrHandler.RegisterRoutes(r)
		r.Get("/api/v1/config", func(w http.ResponseWriter, _ *http.Request) {
			w.Header().Set("Content-Type", "application/json")
			w.Header().Set("Cache-Control", "no-store")
			_ = json.NewEncoder(w).Encode(map[string]any{
				"link_origins": origins, "default_origin": cfg.Server.BaseURL,
				"custom_domains": !split, "sign_in": auth != nil,
			})
		})
	})

	redirectRL := middleware.NewRateLimiter(redisClient, 600, time.Minute, rateKey("redirect"))
	unlockRL := middleware.NewRateLimiter(redisClient, 20, time.Minute, func(r *http.Request) string {
		return "rl:unlock:" + chi.URLParam(r, "code")
	})
	visitor.With(unlockRL.Handler).Post("/api/v1/links/unlock/{code}", linkHandler.UnlockLink)
	visitor.Group(func(r chi.Router) {
		r.Use(redirectRL.Handler)
		redirectHandler.RegisterRoutes(r)
	})
	if cfg.Server.WebRoot != "" {
		web, err := newWeb(cfg.Server.WebRoot)
		if err != nil {
			log.Fatal(err)
		}
		web.assets(dashboard)
		dashboard.Group(func(r chi.Router) {
			if auth != nil {
				r.Use(auth.Require(false))
			}
			for _, route := range []string{"/", "/analytics", "/settings"} {
				r.Get(route, web.index)
			}
			if !split {
				r.Get("/domains", web.index)
			}
		})
		if split {
			web.assets(visitor)
		}
		visitor.Get("/unlock/{code}", web.index)
	}

	servers := []*http.Server{newServer(net.JoinHostPort(cfg.Server.Host, cfg.Server.Port), dashboard)}
	if split {
		servers = append(servers, newServer(net.JoinHostPort(cfg.Server.PublicHost, cfg.Server.PublicPort), visitor))
	}
	serverErrors := make(chan error, len(servers))
	for _, server := range servers {
		go func(srv *http.Server) {
			log.Printf("Server listening on %s", srv.Addr)
			serverErrors <- srv.ListenAndServe()
		}(server)
	}
	signalCtx, stop := signal.NotifyContext(ctx, os.Interrupt, syscall.SIGTERM)
	defer stop()
	select {
	case err := <-serverErrors:
		if !errors.Is(err, http.ErrServerClosed) {
			log.Printf("Server failed: %v", err)
		}
		shutdownServers(servers)
		os.Exit(1)
	case <-signalCtx.Done():
		shutdownServers(servers)
	}
}
