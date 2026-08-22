package middleware

import (
	"context"
	"fmt"
	"net/http"
	"strconv"
	"time"

	"github.com/redis/go-redis/v9"
)

// RateLimiter implements a Redis sliding-window rate limiter.
// It uses an atomic Lua script to ensure correctness under concurrent load.
type RateLimiter struct {
	client  *redis.Client
	limit   int           // Max requests per window
	window  time.Duration // Window duration (e.g. 1 minute)
	keyFunc func(r *http.Request) string
}

// slidingWindowScript uses a sorted-set based sliding window.
// It removes stale entries, adds the current request, and returns the current count.
const slidingWindowScript = `
local key = KEYS[1]
local now = tonumber(ARGV[1])
local window = tonumber(ARGV[2])
local limit = tonumber(ARGV[3])

-- Remove entries older than the window
redis.call("ZREMRANGEBYSCORE", key, "-inf", now - window)

-- Count current requests in window
local count = redis.call("ZCARD", key)

if count < limit then
    -- Add current request (score = timestamp, member = timestamp+random suffix)
    redis.call("ZADD", key, now, now .. "-" .. math.random(1000000))
    redis.call("PEXPIRE", key, window)
    return {count + 1, 0}  -- {current count, blocked}
else
    return {count, 1}       -- {current count, blocked}
end
`

// NewRateLimiter creates a rate limiter middleware.
// limit: max requests, window: time window, keyFunc: extracts the rate-limit key from a request.
func NewRateLimiter(client *redis.Client, limit int, window time.Duration, keyFunc func(r *http.Request) string) *RateLimiter {
	if keyFunc == nil {
		keyFunc = defaultKeyFunc
	}
	return &RateLimiter{
		client:  client,
		limit:   limit,
		window:  window,
		keyFunc: keyFunc,
	}
}

// defaultKeyFunc uses the client IP as the rate limit key.
func defaultKeyFunc(r *http.Request) string {
	return "rl:" + r.RemoteAddr
}

// IPKeyFunc extracts the best-effort client IP from X-Forwarded-For or RemoteAddr.
func IPKeyFunc(r *http.Request) string {
	ip := r.Header.Get("X-Forwarded-For")
	if ip == "" {
		ip = r.Header.Get("X-Real-IP")
	}
	if ip == "" {
		ip = r.RemoteAddr
	}
	return "rl:ip:" + ip
}

// Handler returns an http.Handler middleware that enforces the rate limit.
func (rl *RateLimiter) Handler(next http.Handler) http.Handler {
	script := redis.NewScript(slidingWindowScript)

	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		key := rl.keyFunc(r)
		nowMs := time.Now().UnixMilli()
		windowMs := rl.window.Milliseconds()

		result, err := script.Run(
			context.Background(),
			rl.client,
			[]string{key},
			nowMs, windowMs, rl.limit,
		).Int64Slice()

		// Set standard rate-limit headers regardless of outcome
		w.Header().Set("X-RateLimit-Limit", strconv.Itoa(rl.limit))
		resetTime := time.Now().Add(rl.window).Unix()
		w.Header().Set("X-RateLimit-Reset", strconv.FormatInt(resetTime, 10))

		if err != nil {
			// Redis failure: fail open (allow request, log error)
			next.ServeHTTP(w, r)
			return
		}

		currentCount := result[0]
		blocked := result[1]

		remaining := int64(rl.limit) - currentCount
		if remaining < 0 {
			remaining = 0
		}
		w.Header().Set("X-RateLimit-Remaining", strconv.FormatInt(remaining, 10))

		if blocked == 1 {
			w.Header().Set("Retry-After", strconv.FormatInt(int64(rl.window.Seconds()), 10))
			http.Error(w, fmt.Sprintf(`{"error":"rate limit exceeded","retry_after":%d}`, int64(rl.window.Seconds())), http.StatusTooManyRequests)
			return
		}

		next.ServeHTTP(w, r)
	})
}
