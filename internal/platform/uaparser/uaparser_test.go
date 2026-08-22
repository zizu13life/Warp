package uaparser

import (
	"testing"
)

func TestParseUserAgent(t *testing.T) {
	tests := []struct {
		name       string
		ua         string
		expBrowser string
		expOS      string
		expDevice  string
	}{
		{
			name:       "Chrome on Windows Desktop",
			ua:         "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
			expBrowser: "Chrome",
			expOS:      "Windows",
			expDevice:  "desktop",
		},
		{
			name:       "Safari on iPhone Mobile",
			ua:         "Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.2 Mobile/15E148 Safari/604.1",
			expBrowser: "Safari",
			expOS:      "iOS",
			expDevice:  "mobile",
		},
		{
			name:       "Firefox on Linux Desktop",
			ua:         "Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:121.0) Gecko/20100101 Firefox/121.0",
			expBrowser: "Firefox",
			expOS:      "Linux",
			expDevice:  "desktop",
		},
		{
			name:       "Edge on Windows Desktop",
			ua:         "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 Edg/120.0.0.0",
			expBrowser: "Edge",
			expOS:      "Windows",
			expDevice:  "desktop",
		},
		{
			name:       "Googlebot Crawler",
			ua:         "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
			expBrowser: "Other",
			expOS:      "Other",
			expDevice:  "bot",
		},
		{
			name:       "Curl API Client",
			ua:         "curl/7.88.1",
			expBrowser: "API Client",
			expOS:      "Other",
			expDevice:  "desktop",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			res := ParseUserAgent(tt.ua)
			if res.Browser != tt.expBrowser {
				t.Errorf("Browser mismatch: expected %q, got %q", tt.expBrowser, res.Browser)
			}
			if res.OS != tt.expOS {
				t.Errorf("OS mismatch: expected %q, got %q", tt.expOS, res.OS)
			}
			if res.DeviceType != tt.expDevice {
				t.Errorf("Device mismatch: expected %q, got %q", tt.expDevice, res.DeviceType)
			}
		})
	}
}
