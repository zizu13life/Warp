package domain

// TargetingRule represents a single geo/device-based routing rule.
// Either Country or Device must be set, along with a redirect URL.
//
// Examples:
//   - {"country": "US", "url": "https://us.example.com"}
//   - {"device": "mobile", "url": "https://m.example.com"}
type TargetingRule struct {
	Country string `json:"country,omitempty"` // ISO 3166-1 alpha-2 country code (e.g. "US", "PH", "GB")
	Device  string `json:"device,omitempty"`  // "mobile", "tablet", or "desktop"
	URL     string `json:"url"`               // Redirect destination for this rule
}

// KnownDeviceTypes is the allowed set of device matcher values.
var KnownDeviceTypes = map[string]bool{
	"mobile":  true,
	"tablet":  true,
	"desktop": true,
}
