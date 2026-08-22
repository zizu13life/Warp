package middleware

import (
	"net/http"
	"strings"
)

// socialCrawlerPrefixes contains all known social media crawler user-agent prefixes.
var socialCrawlerPrefixes = []string{
	"twitterbot",
	"facebookexternalhit",
	"facebot",
	"slackbot",
	"linkedinbot",
	"discordbot",
	"whatsapp",
	"telegrambot",
	"applebot",
	"pinterest",
	"googlebot",
	"bingbot",
	"ia_archiver",
	"embedly",
}

// IsSocialCrawler returns true if the request User-Agent belongs to a known social
// media or SEO bot that needs to receive the OpenGraph meta tag HTML response.
func IsSocialCrawler(r *http.Request) bool {
	ua := strings.ToLower(r.UserAgent())
	if ua == "" {
		return false
	}
	for _, prefix := range socialCrawlerPrefixes {
		if strings.Contains(ua, prefix) {
			return true
		}
	}
	return false
}
