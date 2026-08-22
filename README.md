# Warp — Distributed High-Performance URL Shortener & Analytics Engine

<p align="center">
  <strong>A production-grade, self-hosted, distributed URL Shortener and attribution analytics engine.</strong><br>
  Built with Go, Redis, PostgreSQL, and a modern React + Tailwind CSS dashboard.
</p>

---

## ⚡ Overview & Key Highlights

Warp is a high-throughput, low-latency URL shortening platform architected with a strict separation between the **ultra-low-latency public redirect hot-path** (<5ms) and the **rich asynchronous analytics & management path**.

- **🚀 Sub-5ms Hot-Path Redirects**: Redis cache-aside lookup with negative caching (anti-penetration) and graceful circuit degradation to PostgreSQL.
- **📊 Real-Time Asynchronous Analytics**: Non-blocking click ingestion via buffered Go channels & worker pools with batch inserts into PostgreSQL.
- **🛡️ Distributed Sliding-Window Rate Limiter**: Atomic Redis Lua scripts enforcing rate limits (600 req/min for redirects, 60 req/min for management API).
- **🌐 Custom Branded Domains**: Multi-tenant host-header routing with automated DNS TXT verification challenges.
- **📱 Dynamic Server-Side QR Codes**: High-speed PNG QR code generation with 24-hour immutable cache headers.
- **🔒 Built-in Security Protections**: SSRF defense, loopback & private IP address blocking, and URL scheme sanitization.
- **✨ Polished React Dashboard**: Dark-mode dashboard built with Vite, Tailwind CSS, Lucide icons, and Recharts.

---

## 🏗️ System Architecture

```
                                  [ PUBLIC REDIRECT HOT-PATH (<5ms) ]
                                                   │
  User Request ──► Chi HTTP Router ──► Rate Limiter Middleware (Redis Sliding-Window)
                                                   │
                         ┌─────────────────────────┴─────────────────────────┐
                         ▼                                                   ▼
                (1) Cache-Aside Lookup                               (3) Non-Blocking Dispatch
                  ┌──────────────┐                                     ┌──────────────────┐
                  │ Redis Cache  │                                     │ Go Channel Queue │
                  └──────┬───────┘                                     └────────┬─────────┘
                     ┌───┴───┐                                                  ▼
             (Hit)  ┌▼┐     ┌▼┐ (Miss / Redis Down)                    Analytics Worker Pool
                    │ │     │ │                                        (UA & GeoIP parsing)
                    ▼ │     ▼ │                                                 │
          HTTP 301/302 Redirect │                                               ▼
                                ▼                                      Batch Insert into DB
                         ┌──────────────┐                              ┌──────────────────┐
                         │  PostgreSQL  │                              │ PostgreSQL Click │
                         │ (Links Table)│                              │     Storage      │
                         └──────────────┘                              └──────────────────┘


                              [ MANAGEMENT & ANALYTICS PATH (50-150ms) ]
                                                   │
Admin / API ──► /api/v1/links ──► Link & Domain Services ──► PostgreSQL (RW) + Invalidate Redis Cache
            ──► /api/v1/analytics ──► Aggregation Engine ──► PostgreSQL Timeseries & Breakdowns
            ──► /api/v1/domains   ──► DNS TXT Verifier   ──► net.LookupTXT
```

---

## 🚀 Getting Started

### Prerequisites
- [Go 1.22+](https://golang.org/)
- [Docker & Docker Compose](https://www.docker.com/)
- [Node.js 18+](https://nodejs.org/) (for frontend development)

### 1. Clone & Configure
```bash
git clone https://github.com/Giancyril/Warp.git
cd Warp
cp .env.example .env
```

### 2. Start Infrastructure
```bash
docker compose up -d
```
This spins up:
- **PostgreSQL 16** on `localhost:5432`
- **Redis 7** on `localhost:6379`

### 3. Run Backend API
```bash
go run ./cmd/server
```
The server will start listening on `http://localhost:8080`.

### 4. Run Frontend Dashboard
```bash
cd web
npm install
npm run dev
```
Open **http://localhost:5173** to view the live dashboard.

---

## 📡 REST API Reference

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/api/v1/links` | Shorten a new URL (with optional custom slug, domain, expiry) |
| `GET` | `/api/v1/links` | List all links with pagination and click counts |
| `GET` | `/api/v1/links/:id` | Get details for a specific short link |
| `PATCH` | `/api/v1/links/:id` | Update target URL, title, expiration, or active state |
| `DELETE` | `/api/v1/links/:id` | Delete a link and immediately purge cache |
| `GET` | `/api/v1/links/:id/analytics` | Fetch timeseries clicks, referrers, countries, and devices (`?period=7`) |
| `GET` | `/api/v1/links/:id/qr` | Generate dynamic QR code PNG (`?size=256`) |
| `POST` | `/api/v1/domains` | Register a custom domain for branded links |
| `GET` | `/api/v1/domains` | List registered domains and verification status |
| `POST` | `/api/v1/domains/:id/verify` | Trigger DNS TXT record verification challenge |
| `DELETE` | `/api/v1/domains/:id` | Remove a custom domain |
| `GET` | `/:code` | Hot-path public redirect (HTTP 301/302) |
| `GET` | `/healthz` | System health check (DB and Redis status) |

---

## 🧪 Testing & Benchmarks

Run the complete test suite across all services, algorithms, and middleware:
```bash
go test -v ./...
```

Run the hot-path redirect performance benchmark:
```bash
go test -bench=BenchmarkRedirectService_CacheHit -benchmem ./internal/service
```

---

## 📦 Production Deployment

Build the optimized multi-stage Docker container:
```bash
docker build -t warp:latest .
docker run -p 8080:8080 --env-file .env warp:latest
```

---

## 📄 License
MIT License. Open source and self-hostable.
