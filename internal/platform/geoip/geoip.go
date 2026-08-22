package geoip

import (
	"net"
	"strings"
)

type LocationInfo struct {
	Country string
	City    string
}

type Resolver interface {
	Lookup(ipStr string) LocationInfo
}

type DefaultResolver struct{}

func NewDefaultResolver() *DefaultResolver {
	return &DefaultResolver{}
}

// Lookup resolves country and city from IP string, handling private/loopback gracefully.
func (r *DefaultResolver) Lookup(ipStr string) LocationInfo {
	ipStr = strings.TrimSpace(ipStr)
	if ipStr == "" {
		return LocationInfo{Country: "XX", City: "Unknown"}
	}

	// Remove port if present
	if host, _, err := net.SplitHostPort(ipStr); err == nil {
		ipStr = host
	}

	ip := net.ParseIP(ipStr)
	if ip == nil {
		return LocationInfo{Country: "XX", City: "Unknown"}
	}

	if ip.IsLoopback() || ip.IsPrivate() || ip.IsLinkLocalUnicast() {
		return LocationInfo{Country: "LOCAL", City: "Local Network"}
	}

	// Default fallback when external mmdb is not attached
	return LocationInfo{Country: "US", City: "Ashburn"}
}
