package service

import (
	"net/http"
	"strings"

	"github.com/distributed-url-shortener/internal/domain"
)

// EvaluateTargetingRules matches a request against a link's targeting rules and returns
// the redirect URL for the first matching rule, or empty string if no rule matches.
// Rules are evaluated in order — country rules take priority over device rules by convention.
func EvaluateTargetingRules(rules []domain.TargetingRule, r *http.Request) string {
	if len(rules) == 0 {
		return ""
	}

	clientCountry := extractCountry(r)
	clientDevice := detectDevice(r.UserAgent())

	for _, rule := range rules {
		if rule.URL == "" {
			continue
		}
		if rule.Country != "" && strings.EqualFold(rule.Country, clientCountry) {
			return rule.URL
		}
		if rule.Device != "" && strings.EqualFold(rule.Device, clientDevice) {
			return rule.URL
		}
	}

	return "" // No rule matched — use the default original URL
}

// extractCountry reads the client country from Cloudflare / AWS / GCP header conventions.
func extractCountry(r *http.Request) string {
	// Cloudflare
	if c := r.Header.Get("CF-IPCountry"); c != "" && c != "XX" {
		return strings.ToUpper(c)
	}
	// AWS CloudFront
	if c := r.Header.Get("CloudFront-Viewer-Country"); c != "" {
		return strings.ToUpper(c)
	}
	// GCP Load Balancer / generic CDN
	if c := r.Header.Get("X-Country-Code"); c != "" {
		return strings.ToUpper(c)
	}
	return ""
}

// detectDevice classifies UA string into "mobile", "tablet", or "desktop".
func detectDevice(ua string) string {
	ua = strings.ToLower(ua)
	if strings.Contains(ua, "tablet") || strings.Contains(ua, "ipad") {
		return "tablet"
	}
	if strings.Contains(ua, "mobi") || strings.Contains(ua, "android") ||
		strings.Contains(ua, "iphone") || strings.Contains(ua, "ipod") ||
		strings.Contains(ua, "windows phone") {
		return "mobile"
	}
	return "desktop"
}
