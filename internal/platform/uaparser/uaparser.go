package uaparser

import (
	"strings"
)

type ParsedUA struct {
	Browser    string
	OS         string
	DeviceType string
}

// ParseUserAgent extracts Browser, OS, and DeviceType from the raw User-Agent header string.
func ParseUserAgent(ua string) ParsedUA {
	if ua == "" {
		return ParsedUA{
			Browser:    "Direct / None",
			OS:         "Unknown",
			DeviceType: "desktop",
		}
	}

	uaLower := strings.ToLower(ua)
	result := ParsedUA{
		Browser:    "Other",
		OS:         "Other",
		DeviceType: "desktop",
	}

	// 1. Device Type Detection
	if strings.Contains(uaLower, "tablet") || strings.Contains(uaLower, "ipad") {
		result.DeviceType = "tablet"
	} else if strings.Contains(uaLower, "mobile") || strings.Contains(uaLower, "iphone") || strings.Contains(uaLower, "android") {
		result.DeviceType = "mobile"
	} else if strings.Contains(uaLower, "bot") || strings.Contains(uaLower, "crawl") || strings.Contains(uaLower, "spider") {
		result.DeviceType = "bot"
	}

	// 2. OS Detection (Check mobile iOS/Android before desktop macOS/Linux)
	if strings.Contains(uaLower, "iphone") || strings.Contains(uaLower, "ipad") || strings.Contains(uaLower, "ios") {
		result.OS = "iOS"
	} else if strings.Contains(uaLower, "android") {
		result.OS = "Android"
	} else if strings.Contains(uaLower, "windows") {
		result.OS = "Windows"
	} else if strings.Contains(uaLower, "macintosh") || strings.Contains(uaLower, "mac os x") {
		result.OS = "macOS"
	} else if strings.Contains(uaLower, "linux") {
		result.OS = "Linux"
	}

	// 3. Browser Detection (Order matters due to token overlap in User-Agent)
	if strings.Contains(uaLower, "edg/") || strings.Contains(uaLower, "edge/") {
		result.Browser = "Edge"
	} else if strings.Contains(uaLower, "opr/") || strings.Contains(uaLower, "opera") {
		result.Browser = "Opera"
	} else if strings.Contains(uaLower, "chrome") || strings.Contains(uaLower, "crios") {
		result.Browser = "Chrome"
	} else if strings.Contains(uaLower, "firefox") || strings.Contains(uaLower, "fxios") {
		result.Browser = "Firefox"
	} else if strings.Contains(uaLower, "safari") && !strings.Contains(uaLower, "chrome") {
		result.Browser = "Safari"
	} else if strings.Contains(uaLower, "curl") || strings.Contains(uaLower, "wget") || strings.Contains(uaLower, "postman") {
		result.Browser = "API Client"
	}

	return result
}
