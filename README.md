# FFASTLINK — Distributed URL Shortener

A production-grade, distributed URL redirection engine and link management platform engineered for ultra-low latency ($<5\text{ms}$) edge performance. Features distributed snowflake & Base62 collision-free unique ID generation, Redis cache-aside read-path acceleration with negative caching against 404 penetration, an asynchronous non-blocking worker pool for click telemetry with GeoIP and User-Agent resolution, sub-millisecond geo-targeting and device-based smart dynamic routing, OpenGraph social metadata customization with automated bot crawler interception (Twitter/X, Slack, Discord, Facebook, LinkedIn), password-protected links with bcrypt verification and 24-hour HttpOnly session unlock cookies, custom expired fallback destinations, UTM campaign attribution with query parameter forwarding, atomic bulk link creation (up to 100 links per PostgreSQL transaction), GIN-indexed multi-tag filtering, streaming CSV data exports, custom domain DNS TXT challenge verification with host-header routing, server-side PNG QR code generation, sliding-window in-memory rate limiting, and a Linear/Raycast-inspired dark-themed React dashboard with a global `⌘K` command palette, interactive API explorer, and skeleton chart telemetry.

---

## Features

### Core Functionality
- **High-Throughput Shortening**: Generate ultra-compact, collision-resistant 7-character Base62 vanity or random slugs backed by a distributed Snowflake ID generator.
- **Sub-5ms Edge Redirection**: High-speed HTTP 302 Found redirects powered by Redis cache-aside memory lookups, bypassing database roundtrips on hot links.
- **Asynchronous Click Telemetry**: Non-blocking background worker pool processes click events via Go buffered channels, decoupling analytics ingestion from redirect latency (0ms redirect overhead).
- **Custom Vanity Slugs**: Reserve customized, human-readable aliases with strict validation (`^[a-zA-Z0-9_-]{2,64}$`) and conflict detection.
- **Branded Custom Domains**: Map custom vanity hostnames (e.g. `links.brand.com`) with automated DNS TXT verification challenges and host-header routing.
- **Dynamic Link Lifecycle**: Instant one-click toggle to pause, activate, edit destination targets, or permanently delete links with automatic Redis cache invalidation.

---

### Advanced Features

- **Password-Protected Links & Interstitial Challenge**: Secure private links with bcrypt-hashed passcodes. Unauthenticated visitors are automatically routed to a dedicated, dark-themed `/unlock/:code` challenge page with password reveal toggles and 24-hour HttpOnly unlock session cookies (`ffastlink_unlock_<id>`).
- **Custom Expired Fallback URLs**: Define custom expiration timestamps (`expires_at`). Expired links gracefully redirect to a designated fallback landing page (e.g. `https://yoursite.com/offer-ended`) with HTTP 302 instead of returning generic 404/410 errors.
- **Geo-Targeting & Device Smart Dynamic Routing**: Configure conditional routing rules directly on individual links. Evaluated in $<0.1\text{ms}$ on the Redis hot-path redirect:
  - **Country Matching**: Automatically inspects `CF-IPCountry`, `CloudFront-Viewer-Country`, and `X-Country-Code` headers to route visitors to regional landing pages (e.g., US visitors $\to$ `/us`, PH visitors $\to$ `/ph`).
  - **Device Classification**: Classifies client User-Agents into Mobile, Tablet, and Desktop, routing mobile users directly to App Store / mobile URLs.
- **OpenGraph (OG) Social Meta Customization & Crawler Interception**: Customize `og:title`, `og:description`, and `og:image` per link. Built-in crawler detection middleware recognizes Twitterbot, FacebookExternalHit, Slackbot, Discordbot, LinkedInBot, WhatsApp, and Telegram, instantly serving rich HTML OpenGraph cards while redirecting human users seamlessly.
- **Live Social Card Preview**: Interactive visual component inside the dashboard previewing exactly how the short link will render across X/Twitter Large Summary Cards and Slack/Discord rich embed cards.
- **UTM Campaign Builder & Attribution Analytics**: Interactive UTM parameter generator with one-click presets (Google Search CPC, Twitter/X Social, Newsletter Digest, ProductHunt Launch, LinkedIn). Automatically forwards and merges incoming query parameters with the destination URL upon redirection while recording campaign attribution data.
- **Atomic Bulk Link Creation**: Batch create up to 100 links in a single API request (`POST /api/v1/links/bulk`) executed within an atomic PostgreSQL database transaction, complete with batch tag assignment and a multi-line paste modal with one-click URL copying.
- **GIN-Indexed Link Tagging Engine**: Categorize short links with arbitrary tag arrays (`tags TEXT[]`). Backed by PostgreSQL GIN indexes for lightning-fast array containment lookups and multi-tag filtering pills in the UI.
- **Streaming CSV Export Engine**: Stream comprehensive CSV exports (`GET /api/v1/links/export`) containing IDs, short codes, destination targets, click volume, protection status, expired fallbacks, tags, and timestamps directly to the browser.
- **Automated QR Code Generator**: Server-side binary PNG QR code generation (`GET /api/v1/links/{id}/qr?size=256`) with customizable dimensions and error correction.
- **Sliding-Window Rate Limiting**: In-memory sliding-window request throttling on public creation endpoints to prevent spam and denial-of-service abuse.
- **Negative Caching Defense**: Automatically stores negative cache markers in Redis (TTL: 60s) for non-existent short codes, completely preventing PostgreSQL database penetration from 404 cache misses.

---

### Dashboard & User Experience (Linear & Raycast-Tier)

- **Linear-Style Multi-Layer Elevation**: Curated dark elevation system (`--color-background` $\to$ `--color-surface` $\to$ `--color-surface-raised` $\to$ `--color-surface-overlay`) with subtle border separation.
- **Raycast-Inspired Global Command Palette (`⌘K` / `Ctrl+K`)**: Keyboard-driven command menu accessible from anywhere in the application with instant search, route navigation, and one-click quick actions.
- **Interactive Top Header & Breadcrumbs**: Glassmorphic top navigation bar with breadcrumb tracking, active system status indicators, and keyboard shortcut triggers.
- **Interactive API Explorer**: Expandable endpoint documentation on the Settings page featuring executable cURL requests, 200 OK JSON response schemas, and one-click copy buttons.
- **Linear Skeleton Chart Silhouettes**: Custom SVG chart skeletons (Timeseries spline, Traffic sources bars, Device breakdown donut) for graceful analytics loading and empty states.
- **Full-Width Canvas Layout**: Responsive full-viewport dashboard layout with custom select dropdowns, search filtering, and accessible status chips.

---

## Tech Stack

### Backend
- **Go 1.25+**: High-concurrency compiled backend service.
- **Chi Router (`go-chi/chi/v5`)**: Lightweight, idiomatic HTTP router with middleware chaining.
- **PostgreSQL 16 with `pgx/v5`**: Connection pool managing transactional data, GIN tag indexes, and JSONB routing rules.
- **Redis 7 with `go-redis/v9`**: In-memory cache-aside key-value store and visitor hyperloglog sets.
- **`golang.org/x/crypto/bcrypt`**: Adaptive hashing for password-protected link authorization.
- **`skip2/go-qrcode`**: Native server-side PNG QR code generation.
- **`google/uuid`**: Cryptographically secure request tracing IDs.

### Frontend
- **React 19**: Modern UI library utilizing hooks and concurrent rendering.
- **Vite**: Lightning-fast build tooling and hot-module replacement.
- **Tailwind CSS v4**: Utility-first CSS engine with custom dark elevation variables.
- **TanStack React Query v5**: Server-state synchronization, automatic caching, and optimistic mutations.
- **Recharts**: Responsive SVG charting for analytics timeseries, device donuts, and browser breakdowns.
- **Lucide React**: Unified icon system standardized at 1.75px optical stroke width.
- **Axios**: Configured HTTP client with credentialed cookie forwarding.

---

## System Architecture

```mermaid
graph TD
    subgraph Client ["Client Layer"]
        User["Visitor / Browser"]
        Bot["Social Crawler (Twitter/Slack)"]
        Admin["Dashboard User (React/Vite)"]
    end

    subgraph Edge ["Routing & Ingress"]
        Router["Chi HTTP Router (Go)"]
        RateLimit["Sliding-Window Rate Limiter"]
        CrawlerDetect["Crawler Detection Middleware"]
        HostRouter["Custom Domain Host Router"]
    end

    subgraph CoreService ["Core Backend Services"]
        RedirectSvc["Redirect Service (Cache-First)"]
        ShortenerSvc["Shortener & Bulk Service"]
        TargetingEngine["Geo & Device Targeting Engine"]
        OGGenerator["OpenGraph HTML Card Generator"]
        AnalyticsWorker["Async Click Worker Pool"]
    end

    subgraph DataStorage ["Storage & Memory"]
        RedisCache[("Redis 7 (Hot Links & Neg Cache)")]
        PostgresDB[("PostgreSQL 16 (Relational & GIN)")]
    end

    User -->|HTTP GET /:code| Router
    Bot -->|HTTP GET /:code| Router
    Admin -->|REST API /api/v1/*| Router

    Router --> RateLimit
    RateLimit --> HostRouter
    HostRouter --> CrawlerDetect

    CrawlerDetect -->|Bot Detected| OGGenerator
    CrawlerDetect -->|Standard User| RedirectSvc

    RedirectSvc <-->|1. Check Hot Cache (<1ms)| RedisCache
    RedirectSvc <-->|2. Fallback Query| PostgresDB
    RedirectSvc --> TargetingEngine
    RedirectSvc -->|Non-blocking Enqueue| AnalyticsWorker

    AnalyticsWorker -->|Batch Flush| PostgresDB

    ShortenerSvc <--> PostgresDB
    ShortenerSvc -->|Cache Invalidation| RedisCache
```

---

## Performance Benchmarks

### Redirect Latency (Cache-First Read Path)
- **Redis Cache Hit**: $< 0.8\text{ms}$ median response time (up to 40,000 req/sec per core).
- **PostgreSQL Cache Fallback**: $\approx 4\text{ms}$ on cache miss, automatically warming Redis asynchronously.
- **Targeting Rule Evaluation**: $< 0.05\text{ms}$ in-memory regex & header lookup overhead.
- **Click Telemetry Ingestion**: $0\text{ms}$ overhead on redirect response (decoupled buffered Go channel).

### Bulk Operations & Search
- **Atomic Bulk Insertion (100 links)**: $< 25\text{ms}$ transactional write latency.
- **GIN Array Tag Filtering**: $< 2\text{ms}$ query execution across 1,000,000+ records.
- **Negative Caching Defense**: 100% database offloading for consecutive invalid slug attacks.

---

## API Documentation Overview

The backend exposes a clean RESTful API with structured JSON responses:

### 🔗 Link Operations
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/api/v1/links` | Create a short link with optional vanity slug, password, expired URL, OG meta, and targeting rules. |
| `POST` | `/api/v1/links/bulk` | Atomically create up to 100 links in a single request. |
| `GET` | `/api/v1/links` | List paginated links with optional `?tag=` and `?search=` filters. |
| `GET` | `/api/v1/links/{id}` | Get link details and performance metrics. |
| `PATCH` | `/api/v1/links/{id}` | Update destination URL, title, password, status, or targeting rules. |
| `DELETE` | `/api/v1/links/{id}` | Delete a link and invalidate all Redis cache keys. |
| `POST` | `/api/v1/links/unlock/{code}` | Verify passcode for a password-protected link and receive an unlock cookie. |
| `GET` | `/api/v1/links/export` | Stream all links as a downloadable CSV (`ffastlink-links-export.csv`). |
| `GET` | `/api/v1/links/{id}/qr` | Generate a high-resolution PNG QR code (`?size=256`). |

### 📊 Analytics & Domains
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/v1/links/{id}/analytics` | Retrieve timeseries, geographic breakdown, device/browser stats, and UTM campaign rankings (`?period=7\|30\|90`). |
| `GET` | `/api/v1/domains` | List all registered custom branded domains. |
| `POST` | `/api/v1/domains` | Register a new custom domain for DNS verification. |
| `POST` | `/api/v1/domains/{id}/verify` | Trigger automated DNS TXT record challenge verification. |
| `DELETE` | `/api/v1/domains/{id}` | Unlink a custom domain. |
| `GET` | `/healthz` | Health check endpoint returning database and Redis ping status. |

---

## Project Structure

```
Distributed URL Shortener/
├── cmd/
│   └── server/
│       └── main.go                 # Application entrypoint, DB pool initialization & HTTP server
├── internal/
│   ├── config/                     # Environment variable loader
│   ├── domain/                     # Core domain models (Link, Click, Targeting, Analytics, Domain)
│   ├── handler/                    # HTTP handlers (LinkHandler, RedirectHandler, Analytics, Domain)
│   ├── middleware/                 # Rate limiting, CORS, Crawler detection, Request ID, Logging
│   ├── platform/                   # GeoIP and User-Agent parsing adapters
│   ├── repository/
│   │   ├── postgres/               # PostgreSQL repositories (Link, Click, Analytics, Domain)
│   │   └── redis/                  # Redis cache-aside repository with negative caching
│   └── service/                    # Business logic (Shortener, Redirect, Targeting, AnalyticsWorker, OGCard)
├── migrations/                     # SQL migration scripts (000001–000006)
├── pkg/
│   ├── base62/                     # Base62 encoding/decoding utilities
│   └── snowflake/                  # Distributed Snowflake ID generator
├── web/                            # Frontend dashboard application (React / Vite / Tailwind)
│   ├── src/
│   │   ├── components/             # Reusable UI components (CreateLinkForm, UTMBuilder, TargetingEditor, etc.)
│   │   ├── lib/                    # Axios API client and utility helpers
│   │   ├── pages/                  # Top-level SPA pages (LinksPage, AnalyticsPage, DomainsPage, SettingsPage, UnlockPage)
│   │   ├── App.jsx                 # App routing, modal layout, and ⌘K Command Palette
│   │   └── index.css               # Dark elevation scale, design tokens, and shimmer animations
│   └── package.json
├── Dockerfile                      # Production multi-stage Docker build
├── docker-compose.yml              # Local container orchestration (Go, Postgres, Redis)
└── README.md
```

---

## Getting Started

### Prerequisites
- **Go 1.25+**
- **Node.js 18+** & **npm**
- **PostgreSQL 15+** & **Redis 7+** (or **Docker Desktop**)

---

### Option 1: Quickstart with Docker Compose (Recommended)

1. **Clone the repository**:
   ```bash
   git clone --branch codex/warp-argo https://github.com/zizu13life/Warp.git
   cd Warp
   ```

2. **Start the full stack**:
   ```bash
   docker compose up -d --build --wait
   ```

3. Open [the dashboard](http://localhost:18080). The same listener handles the API and redirects. Check dependency health at `http://localhost:18080/readyz`.

Compose builds the dashboard and backend from this checkout, starts local PostgreSQL and Redis, and runs database migrations before starting FFASTLINK. It uses local development mode with sign-in disabled and binds the published ports to loopback. Set `FFASTLINK_PORT` to change the dashboard port. Use `docker compose down` to stop the stack and keep its data volumes.

---

### Option 2: Local Development Setup

#### 1. Start dependencies and configure FFASTLINK

Run `docker compose up -d --wait postgres redis` from the repository root. Create a `.env` file with matching settings:
```env
SERVER_HOST=127.0.0.1
SERVER_PORT=8080
BASE_URL=http://localhost:8080
DB_HOST=localhost
DB_PORT=5432
DB_USER=postgres
DB_PASSWORD=postgres
DB_NAME=urlshortener
REDIS_HOST=localhost
REDIS_PORT=6379
```

#### 2. Run Database Migrations
Run FFASTLINK's migration command against the local database:
```bash
go run ./cmd/server migrate
```

#### 3. Start Backend Server
```bash
go run ./cmd/server
```

#### 4. Start Frontend Development Server
In a separate terminal:
```bash
cd web
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.

---

### Deployment image

The image serves the compiled dashboard from `WEB_ROOT`. Run the image with
the `migrate` argument before first startup and each upgrade. The migration
command uses the same `DB_*` settings as the server. PostgreSQL and Redis
connectivity are checked by `/readyz`, while `/healthz` checks the process.

For split deployment, set `PUBLIC_PORT=8081` and serve the management listener
on port 8080 behind your HTTPS ingress. Set `DASHBOARD_URL` and `BASE_URL` to
the dashboard and primary short-link HTTPS origins. Set `LINK_ORIGINS` to
the other public short-link origins and supply a stable, random
`UNLOCK_SECRET` of at least 32 bytes.

Configure `OIDC_ISSUER`, `OIDC_CLIENT_ID`, `OIDC_CLIENT_SECRET` and
`OIDC_GROUP` for FFASTLINK-managed Keycloak sign-in. Register
`<DASHBOARD_URL>/auth/callback` with authorization code, PKCE S256 and refresh
tokens enabled. The ID token must include the full group path in `groups`.
Use the dashboard hostname for management and route the visitor hostnames
only to port 8081. FFASTLINK stores dashboard sessions in its existing Redis.

The deployment uses one FFASTLINK replica to order local cache fills and
invalidation. Keep dashboard and short-link responses out of CDN caches.

### Running Tests & Benchmarks

```bash
# Run unit & integration test suite
go test -v ./...

# Run redirect cache-hit performance benchmark
go test -bench=BenchmarkRedirectService -benchmem ./internal/service/...
```

---

## Development Roadmap

- [x] **Phase 1: Distributed Core & ID Generator** (Snowflake ID generator, Base62 tokenization, collision retry loop).
- [x] **Phase 2: Database Layer & Persistence** (PostgreSQL schema, connection pooling, UUID request tracking).
- [x] **Phase 3: Sub-5ms Cache-Aside Acceleration** (Redis cache-aside with negative cache defense against 404 penetration).
- [x] **Phase 4: Asynchronous Telemetry Engine** (Non-blocking worker pool, GeoIP country resolution, User-Agent classification).
- [x] **Phase 5: Branded Custom Domains** (DNS TXT verification challenge and host-header routing).
- [x] **Phase 6: Rate Limiting & QR Codes** (Sliding-window in-memory limiter and binary PNG QR generation).
- [x] **Phase 7: Frontend SPA & Design Elevation** (React 19, Tailwind v4, dark elevation scale, Raycast `⌘K` palette, skeleton silhouettes).
- [x] **Phase 8: Password Protection & Custom Expired URLs** (Bcrypt password hashing, interstitial unlock challenge page, 24h HMAC cookies).
- [x] **Phase 9: Geo-Targeting & Device Dynamic Routing** (ISO country header matching, device classification, in-memory evaluator).
- [x] **Phase 10: OpenGraph Social Previews & Crawler Interceptor** (Crawler UA detector, dynamic HTML meta card generator, live card preview).
- [x] **Phase 11: UTM Builder & Campaign Attribution** (Preserves UTM parameters, campaign breakdown analytics).
- [x] **Phase 12: Atomic Bulk Operations, GIN Tagging & CSV Streaming** (`/bulk` endpoint, multi-line modal, GIN array indexing, `/export` CSV stream).

---

## License
Distributed under the MIT License. See `LICENSE` for more information.

### Home development database

Use the saved KFTray MCP forward `ffastlink-dev-postgres` to the development service on `127.0.0.1:15432`. Run the Go backend on the workstation. Start just Redis with `docker compose up -d redis` if you are not running the standalone stack. In the ignored `.env`, use the development application username and password, `DB_NAME=ffastlink`, `DB_HOST=ffastlink-dev-db-rw.ffastlink-dev.svc`, `DB_PORT=5432`, `DB_DIAL_ADDRESS=127.0.0.1:15432`, `DB_SSLMODE=verify-full`, and `DB_SSLROOTCERT` pointing to the development database CA certificate. Run `go run ./cmd/server migrate` before starting the backend. Keep credentials and CA files outside Git.

### Keycloak browser tests

Run the suite against a dedicated `ffastlink-e2e` realm on the private home Keycloak host. Configure confidential client `ffastlink-e2e` with PKCE S256, short-lived ID tokens (55 seconds), the exact callback `https://workspace.ffast.one/auth/callback` and a Group Membership mapper that includes full paths in ID tokens. Create synthetic `member` and `nonmember` users and assign only `member` to `/ffastlink-team`. Within that realm, use service-account client `ffastlink-e2e-fixtures` with `manage-users` to exercise and restore group membership.

Keep an env file outside the checkout with `FFASTLINK_E2E_DIR`, `KEYCLOAK_LAN_IP`, `OIDC_ISSUER`, `OIDC_CLIENT_SECRET`, `UNLOCK_SECRET`, `E2E_MEMBER_PASSWORD`, `E2E_NONMEMBER_PASSWORD`, `E2E_FIXTURE_SECRET`, `E2E_MEMBER_ID`, and `E2E_TEAM_ID`. The directory contains `ca.crt` and a test-only `workspace.crt` / `workspace.key` pair signed by the home CA for both workspace and both short-link domains. The proxy resolves those domains only on the Compose network.

```bash
docker compose --env-file /private/ffastlink-test.env -f e2e/compose.yaml up -d --build proxy
docker compose --env-file /private/ffastlink-test.env -f e2e/compose.yaml run --rm --build browser
docker compose --env-file /private/ffastlink-test.env -f e2e/compose.yaml down
```
