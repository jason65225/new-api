package controller

import (
	"fmt"
	"net/http"
	"net/url"
	"os"
	"strings"
	"time"

	"github.com/QuantumNous/new-api/model"
	"github.com/QuantumNous/new-api/service/publicapi"
	"github.com/QuantumNous/new-api/setting/system_setting"
	"github.com/gin-gonic/gin"
)

var publicLocales = []string{"en", "zh-TW", "ja", "fr", "ru", "vi", "es"}

var canonicalLocaleByLower = map[string]string{
	"en":    "en",
	"zh-tw": "zh-TW",
	"ja":    "ja",
	"fr":    "fr",
	"ru":    "ru",
	"vi":    "vi",
	"es":    "es",
}

var staticPublicPaths = []string{
	"/",
	"/capabilities",
	"/docs",
	"/pricing",
	"/contact",
	"/privacy",
	"/terms",
}

var robotsDisallowPaths = []string{
	"/dashboard",
	"/console",
	"/home-featured",
	"/system-settings",
	"/capability-management",
	"/channels",
	"/models",
	"/users",
	"/keys",
	"/wallet",
	"/media",
	"/usage-logs",
	"/playground",
	"/profile",
	"/security",
	"/statements",
	"/statement-disputes",
	"/subscriptions",
	"/redemption-codes",
	"/task-plugins",
	"/request-processing",
	"/system-info",
	"/chat",
	"/chat2link",
	"/oauth",
	"/setup",
	"/api",
	"/v1/",
	"/mcp",
	"/sign-in",
	"/sign-up",
	"/login",
	"/register",
	"/reset",
	"/otp",
	"/forgot-password",
	"/user/reset",
}

var privateSPAPrefixes = []string{
	"/dashboard",
	"/home-featured",
	"/system-settings",
	"/capability-management",
	"/channels",
	"/models",
	"/users",
	"/keys",
	"/wallet",
	"/media",
	"/usage-logs",
	"/playground",
	"/profile",
	"/security",
	"/statements",
	"/statement-disputes",
	"/subscriptions",
	"/redemption-codes",
	"/task-plugins",
	"/request-processing",
	"/system-info",
	"/chat",
	"/oauth/",
}

var privateSPAExactPaths = map[string]struct{}{
	"/console/capabilities": {},
	"/console/docs":         {},
	"/chat2link":            {},
	"/sign-in":              {},
	"/sign-up":              {},
	"/login":                {},
	"/register":             {},
	"/reset":                {},
	"/otp":                  {},
	"/forgot-password":      {},
	"/user/reset":           {},
	"/setup":                {},
	"/401":                  {},
	"/403":                  {},
	"/404":                  {},
	"/500":                  {},
	"/503":                  {},
}

func normalizeOrigin(raw string) string {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return ""
	}
	parsed, err := url.Parse(trimmed)
	if err != nil || parsed.Host == "" {
		return ""
	}
	scheme := strings.ToLower(parsed.Scheme)
	if scheme != "http" && scheme != "https" {
		return ""
	}
	return scheme + "://" + parsed.Host
}

func PublicSiteOrigin() string {
	if base := normalizeOrigin(system_setting.ServerAddress); base != "" {
		return base
	}
	if base := normalizeOrigin(system_setting.ApiBaseUrl); base != "" {
		return base
	}
	return ""
}

func localizePublicPath(locale string, internalPath string) string {
	if internalPath == "" {
		internalPath = "/"
	}
	if !strings.HasPrefix(internalPath, "/") {
		internalPath = "/" + internalPath
	}
	if locale == "" || locale == "en" {
		return internalPath
	}
	if internalPath == "/" {
		return "/" + locale
	}
	return "/" + locale + internalPath
}

func splitLocalePrefix(path string) (locale string, rest string, hasPrefix bool) {
	if path == "" || path == "/" {
		return "en", "/", false
	}
	trimmed := strings.TrimPrefix(path, "/")
	seg, remainder, found := strings.Cut(trimmed, "/")
	canon, ok := canonicalLocaleByLower[strings.ToLower(seg)]
	if !ok {
		return "en", path, false
	}
	if !found || remainder == "" {
		return canon, "/", true
	}
	return canon, "/" + remainder, true
}

func isSafePublicCapabilityID(publicID string) bool {
	id := strings.TrimSpace(publicID)
	if id == "" || id == "." || id == ".." || strings.Contains(id, "/") {
		return false
	}
	return !containsUpstreamLeak(id)
}

func containsUpstreamLeak(text string) bool {
	if strings.TrimSpace(text) == "" {
		return false
	}
	if publicapi.ContainsLeak(text) {
		return true
	}
	lower := strings.ToLower(text)
	for _, token := range []string{"星鉴", "星鑑", "xingjian", "xj/"} {
		if strings.Contains(lower, token) || strings.Contains(text, token) {
			return true
		}
	}
	return false
}

func GetRobotsTxt(c *gin.Context) {
	origin := PublicSiteOrigin()
	sitemap := "/sitemap.xml"
	if origin != "" {
		sitemap = origin + "/sitemap.xml"
	}
	lines := make([]string, 0, len(robotsDisallowPaths)+3)
	lines = append(lines, "User-agent: *")
	for _, p := range robotsDisallowPaths {
		lines = append(lines, "Disallow: "+p)
	}
	lines = append(lines, "Sitemap: "+sitemap, "")
	body := strings.Join(lines, "\n")
	c.Header("Cache-Control", "public, max-age=300")
	c.Data(http.StatusOK, "text/plain; charset=utf-8", []byte(body))
}

func GetSitemapXML(c *gin.Context) {
	origin := PublicSiteOrigin()
	if origin == "" {
		origin = strings.TrimRight(requestOrigin(c), "/")
	}
	now := staticPageLastmod()
	type sitemapEntry struct {
		internalPath string
		lastmod      string
	}
	entries := make([]sitemapEntry, 0, len(staticPublicPaths)+16)
	for _, p := range staticPublicPaths {
		entries = append(entries, sitemapEntry{internalPath: p, lastmod: now})
	}

	items, err := model.ListEnabledCapabilities()
	if err != nil {
		c.Header("Retry-After", "60")
		c.Header("X-Robots-Tag", "noindex, nofollow")
		c.Header("Cache-Control", "no-store")
		c.Data(http.StatusServiceUnavailable, "text/plain; charset=utf-8", []byte("service temporarily unavailable"))
		return
	}

	latest := int64(0)
	seenCap := make(map[string]struct{}, len(items))
	for _, item := range items {
		if !isSafePublicCapabilityID(item.PublicID) {
			continue
		}
		if _, dup := seenCap[item.PublicID]; dup {
			continue
		}
		seenCap[item.PublicID] = struct{}{}
		stamp := item.UpdatedTime
		if stamp <= 0 {
			stamp = item.CreatedTime
		}
		if stamp > latest {
			latest = stamp
		}
		lastmod := now
		if stamp > 0 {
			lastmod = time.Unix(stamp, 0).UTC().Format("2006-01-02")
		}
		entries = append(entries, sitemapEntry{
			internalPath: "/docs/" + url.PathEscape(item.PublicID),
			lastmod:      lastmod,
		})
	}
	if latest > 0 {
		day := time.Unix(latest, 0).UTC().Format("2006-01-02")
		for i := range entries {
			if entries[i].internalPath == "/" || entries[i].internalPath == "/capabilities" || entries[i].internalPath == "/docs" || entries[i].internalPath == "/pricing" {
				entries[i].lastmod = day
			}
		}
	}

	var b strings.Builder
	b.WriteString(`<?xml version="1.0" encoding="UTF-8"?>`)
	b.WriteString(`<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">`)
	for _, entry := range entries {
		for _, loc := range publicLocales {
			fullLoc := origin + localizePublicPath(loc, entry.internalPath)
			b.WriteString("<url><loc>")
			b.WriteString(xmlEscape(fullLoc))
			b.WriteString("</loc><lastmod>")
			b.WriteString(entry.lastmod)
			b.WriteString("</lastmod>")
			for _, alt := range publicLocales {
				altURL := origin + localizePublicPath(alt, entry.internalPath)
				b.WriteString(`<xhtml:link rel="alternate" hreflang="`)
				b.WriteString(xmlEscape(alt))
				b.WriteString(`" href="`)
				b.WriteString(xmlEscape(altURL))
				b.WriteString(`"/>`)
			}
			xDefaultURL := origin + localizePublicPath("en", entry.internalPath)
			b.WriteString(`<xhtml:link rel="alternate" hreflang="x-default" href="`)
			b.WriteString(xmlEscape(xDefaultURL))
			b.WriteString(`"/>`)
			b.WriteString("</url>")
		}
	}
	b.WriteString("</urlset>")
	c.Header("Cache-Control", "public, max-age=300")
	c.Data(http.StatusOK, "application/xml; charset=utf-8", []byte(b.String()))
}

func staticPageLastmod() string {
	if exe, err := os.Executable(); err == nil {
		if info, statErr := os.Stat(exe); statErr == nil {
			return info.ModTime().UTC().Format("2006-01-02")
		}
	}
	return time.Now().UTC().Format("2006-01-02")
}

func requestOrigin(c *gin.Context) string {
	scheme := "https"
	if c.Request.TLS == nil && !strings.EqualFold(c.GetHeader("X-Forwarded-Proto"), "https") {
		scheme = "http"
	}
	host := c.Request.Host
	if forwarded := strings.TrimSpace(c.GetHeader("X-Forwarded-Host")); forwarded != "" {
		host = forwarded
	}
	return fmt.Sprintf("%s://%s", scheme, host)
}

func xmlEscape(value string) string {
	replacer := strings.NewReplacer(
		"&", "&amp;",
		"<", "&lt;",
		">", "&gt;",
		`"`, "&quot;",
		"'", "&apos;",
	)
	return replacer.Replace(value)
}

func isStaticPublicPath(p string) bool {
	for _, candidate := range staticPublicPaths {
		if p == candidate {
			return true
		}
	}
	return false
}

func isPublicOrRedirectableInternalPath(p string) bool {
	if isStaticPublicPath(p) {
		return true
	}
	if strings.HasPrefix(p, "/docs/") && !strings.Contains(strings.TrimPrefix(p, "/docs/"), "/") {
		return true
	}
	switch p {
	case "/about", "/rankings", "/privacy-policy", "/user-agreement":
		return true
	}
	return strings.HasPrefix(p, "/pricing/")
}

func PublicPathRedirect(c *gin.Context) bool {
	if c.Request.Method != http.MethodGet && c.Request.Method != http.MethodHead {
		return false
	}
	rawPath := c.Request.URL.Path
	if rawPath == "" {
		rawPath = "/"
	}
	// Never touch API, relay, or static asset paths.
	if strings.HasPrefix(rawPath, "/api") || strings.HasPrefix(rawPath, "/v1") || strings.HasPrefix(rawPath, "/assets") || strings.HasPrefix(rawPath, "/static") {
		return false
	}

	changed := false
	noindexRedirect := false
	cleanPath := rawPath
	if cleanPath != "/" && strings.HasSuffix(cleanPath, "/") {
		trimmed := strings.TrimRight(cleanPath, "/")
		if trimmed == "" {
			trimmed = "/"
		}
		cleanPath = trimmed
		changed = true
	}

	// Extract first path segment for locale handling.
	locale := "en"
	rest := cleanPath
	trimmed := strings.TrimPrefix(cleanPath, "/")
	seg, remainder, found := strings.Cut(trimmed, "/")
	segLower := strings.ToLower(seg)

	if segLower == "zh-cn" || segLower == "zh-hans" || segLower == "zh" {
		nextRest := "/"
		if found && remainder != "" {
			nextRest = "/" + remainder
		}
		if isPublicOrRedirectableInternalPath(nextRest) {
			locale = "zh-TW"
			rest = nextRest
			changed = true
		}
	} else if canon, ok := canonicalLocaleByLower[segLower]; ok {
		nextRest := "/"
		if found && remainder != "" {
			nextRest = "/" + remainder
		}
		if canon == "en" {
			// /en and /en/<public> -> unprefixed English URL
			if isPublicOrRedirectableInternalPath(nextRest) {
				locale = "en"
				rest = nextRest
				changed = true
			}
		} else if isPublicOrRedirectableInternalPath(nextRest) {
			locale = canon
			rest = nextRest
			if seg != canon {
				changed = true
			}
		}
	}

	// Legacy aliases on internal path.
	switch {
	case rest == "/about":
		rest = "/"
		changed = true
	case rest == "/rankings":
		rest = "/"
		changed = true
		noindexRedirect = true
	case rest == "/privacy-policy":
		rest = "/privacy"
		changed = true
	case rest == "/user-agreement":
		rest = "/terms"
		changed = true
	case strings.HasPrefix(rest, "/pricing/"):
		rest = "/capabilities"
		changed = true
	}

	// Legacy /docs?capability=<id> -> /docs/<id> (or strip empty capability param).
	query := c.Request.URL.Query()
	if rest == "/docs" && query.Has("capability") {
		capID := strings.TrimSpace(query.Get("capability"))
		query.Del("capability")
		if capID != "" && capID != "." && capID != ".." && !strings.Contains(capID, "/") {
			rest = "/docs/" + url.PathEscape(capID)
		}
		changed = true
	}

	if !changed {
		return false
	}

	target := localizePublicPath(locale, rest)
	if !strings.HasPrefix(target, "/") || strings.HasPrefix(target, "//") {
		return false
	}
	if encodedQuery := query.Encode(); encodedQuery != "" {
		target = target + "?" + encodedQuery
	}
	if noindexRedirect {
		c.Header("X-Robots-Tag", "noindex, nofollow")
	}
	c.Redirect(http.StatusMovedPermanently, target)
	return true
}

func IsPrivateSPAPath(path string) bool {
	p := strings.TrimRight(path, "/")
	if p == "" {
		p = "/"
	}
	if _, ok := privateSPAExactPaths[p]; ok {
		return true
	}
	for _, prefix := range privateSPAPrefixes {
		if p == prefix || strings.HasPrefix(p, prefix+"/") || (strings.HasSuffix(prefix, "/") && strings.HasPrefix(p, prefix)) {
			return true
		}
	}
	return false
}

func IsPublicSPAPath(path string) bool {
	p := strings.TrimRight(path, "/")
	if p == "" {
		p = "/"
	}
	if IsPrivateSPAPath(p) {
		return true
	}
	_, rest, _ := splitLocalePrefix(p)
	if isStaticPublicPath(rest) {
		return true
	}
	if strings.HasPrefix(rest, "/docs/") {
		capID := strings.TrimPrefix(rest, "/docs/")
		if capID != "" && !strings.Contains(capID, "/") {
			return true
		}
	}
	return false
}
