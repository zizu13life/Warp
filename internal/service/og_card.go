package service

import (
	"fmt"
	"html"
	"net/http"
	"strings"

	"github.com/distributed-url-shortener/internal/domain"
)

// RenderOGCard generates an HTML response with OpenGraph meta tags for social crawlers.
// Crawlers receive this HTML instantly — humans get the standard 302 redirect.
func RenderOGCard(w http.ResponseWriter, link *domain.Link, shortURL string) {
	title := "FFASTLINK — Short Link"
	description := fmt.Sprintf("Visit %s via FFASTLINK, the high-performance URL shortener.", link.OriginalURL)
	image := ""

	if link.OGTitle != nil && *link.OGTitle != "" {
		title = *link.OGTitle
	} else if link.Title != nil && *link.Title != "" {
		title = *link.Title
	}
	if link.OGDescription != nil {
		description = *link.OGDescription
	}
	if link.OGImage != nil {
		image = *link.OGImage
	}

	// Escape for safe HTML attribute injection
	esc := html.EscapeString

	var sb strings.Builder
	sb.WriteString(`<!DOCTYPE html><html lang="en"><head>`)
	sb.WriteString(`<meta charset="UTF-8">`)
	sb.WriteString(fmt.Sprintf(`<title>%s</title>`, esc(title)))

	// Standard Open Graph
	sb.WriteString(fmt.Sprintf(`<meta property="og:title" content="%s">`, esc(title)))
	sb.WriteString(fmt.Sprintf(`<meta property="og:description" content="%s">`, esc(description)))
	sb.WriteString(fmt.Sprintf(`<meta property="og:url" content="%s">`, esc(shortURL)))
	sb.WriteString(`<meta property="og:type" content="website">`)
	if image != "" {
		sb.WriteString(fmt.Sprintf(`<meta property="og:image" content="%s">`, esc(image)))
	}

	// Twitter Card
	sb.WriteString(`<meta name="twitter:card" content="summary_large_image">`)
	sb.WriteString(fmt.Sprintf(`<meta name="twitter:title" content="%s">`, esc(title)))
	sb.WriteString(fmt.Sprintf(`<meta name="twitter:description" content="%s">`, esc(description)))
	if image != "" {
		sb.WriteString(fmt.Sprintf(`<meta name="twitter:image" content="%s">`, esc(image)))
	}

	// Canonical redirect for non-crawlers that end up here
	sb.WriteString(fmt.Sprintf(`<meta http-equiv="refresh" content="0;url=%s">`, esc(link.OriginalURL)))
	sb.WriteString(fmt.Sprintf(`<link rel="canonical" href="%s">`, esc(link.OriginalURL)))
	sb.WriteString(`</head><body></body></html>`)

	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	w.Header().Set("Cache-Control", "public, max-age=300")
	w.WriteHeader(http.StatusOK)
	_, _ = w.Write([]byte(sb.String()))
}
