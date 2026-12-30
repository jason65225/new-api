package controller

import (
	"fmt"
	"net/http"
	"os"
	"strings"
	"time"

	"github.com/QuantumNous/new-api/model"
	"github.com/QuantumNous/new-api/setting/system_setting"
	"github.com/gin-gonic/gin"
)

func PublicSiteOrigin() string {
	base := strings.TrimRight(strings.TrimSpace(system_setting.ServerAddress), "/")
	if base == "" {
		base = strings.TrimRight(strings.TrimSpace(system_setting.ApiBaseUrl), "/")
	}
	if base == "" {
		return ""
	}
	return base
}

func GetRobotsTxt(c *gin.Context) {
	origin := PublicSiteOrigin()
	sitemap := "/sitemap.xml"
	if origin != "" {
		sitemap = origin + "/sitemap.xml"
	}
	body := strings.Join([]string{
		"User-agent: *",
		"Disallow: /dashboard",
		"Disallow: /console",
		"Disallow: /system-settings",
		"Disallow: /capability-management",
		"Disallow: /channels",
		"Disallow: /models",
		"Disallow: /users",
		"Disallow: /keys",
		"Disallow: /wallet",
		"Disallow: /media",
		"Disallow: /usage-logs",
		"Disallow: /playground",
		"Disallow: /profile",
		"Disallow: /security",
		"Disallow: /statements",
		"Disallow: /subscriptions",
		"Disallow: /redemption-codes",
		"Disallow: /task-plugins",
		"Disallow: /request-processing",
		"Disallow: /system-info",
		"Disallow: /api",
		"Disallow: /sign-in",
		"Disallow: /sign-up",
		"Disallow: /login",
		"Disallow: /register",
		"Disallow: /reset",
		"Disallow: /otp",
		"Disallow: /forgot-password",
		"Disallow: /user/reset",
		"Sitemap: " + sitemap,
		"",
	}, "\n")
	c.Header("Cache-Control", "public, max-age=300")
	c.Data(http.StatusOK, "text/plain; charset=utf-8", []byte(body))
}

func GetSitemapXML(c *gin.Context) {
	origin := PublicSiteOrigin()
	if origin == "" {
		origin = strings.TrimRight(requestOrigin(c), "/")
	}
	now := staticPageLastmod()
	type sitemapURL struct {
		path    string
		lastmod string
	}
	urls := []sitemapURL{
		{"/", now},
		{"/capabilities", now},
		{"/docs", now},
		{"/pricing", now},
		{"/contact", now},
		{"/privacy", now},
		{"/terms", now},
	}
	items, err := model.ListEnabledCapabilities()
	latest := int64(0)
	if err == nil {
		for _, item := range items {
			if strings.TrimSpace(item.PublicID) == "" {
				continue
			}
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
			urls = append(urls, sitemapURL{"/docs?capability=" + item.PublicID, lastmod})
		}
	}
	if latest > 0 {
		day := time.Unix(latest, 0).UTC().Format("2006-01-02")
		for i := range urls {
			if urls[i].path == "/" || urls[i].path == "/capabilities" || urls[i].path == "/docs" || urls[i].path == "/pricing" {
				urls[i].lastmod = day
			}
		}
	}
	var b strings.Builder
	b.WriteString(`<?xml version="1.0" encoding="UTF-8"?>`)
	b.WriteString(`<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`)
	for _, item := range urls {
		loc := origin + item.path
		b.WriteString("<url><loc>")
		b.WriteString(xmlEscape(loc))
		b.WriteString("</loc><lastmod>")
		b.WriteString(item.lastmod)
		b.WriteString("</lastmod></url>")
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

func PublicPathRedirect(c *gin.Context) bool {
	path := strings.TrimRight(c.Request.URL.Path, "/")
	if path == "" {
		path = "/"
	}
	target := ""
	switch {
	case path == "/about":
		target = "/"
	case path == "/rankings":
		target = "/capabilities"
	case path == "/privacy-policy":
		target = "/privacy"
	case path == "/user-agreement":
		target = "/terms"
	case strings.HasPrefix(path, "/pricing/"):
		target = "/pricing"
	}
	if target == "" {
		return false
	}
	c.Redirect(http.StatusMovedPermanently, target)
	return true
}

func IsPublicSPAPath(path string) bool {
	path = strings.TrimRight(path, "/")
	if path == "" {
		path = "/"
	}
	switch path {
	case "/", "/capabilities", "/docs", "/pricing", "/contact", "/privacy", "/terms",
		"/console/capabilities", "/console/docs",
		"/sign-in", "/sign-up", "/login", "/register", "/reset", "/otp",
		"/forgot-password", "/user/reset", "/setup",
		"/401", "/403", "/404", "/500", "/503":
		return true
	}
	if strings.HasPrefix(path, "/oauth/") {
		return true
	}
	if strings.HasPrefix(path, "/dashboard") ||
		strings.HasPrefix(path, "/system-settings") ||
		strings.HasPrefix(path, "/capability-management") ||
		strings.HasPrefix(path, "/channels") ||
		strings.HasPrefix(path, "/models") ||
		strings.HasPrefix(path, "/users") ||
		strings.HasPrefix(path, "/keys") ||
		strings.HasPrefix(path, "/wallet") ||
		strings.HasPrefix(path, "/media") ||
		strings.HasPrefix(path, "/usage-logs") ||
		strings.HasPrefix(path, "/playground") ||
		strings.HasPrefix(path, "/profile") ||
		strings.HasPrefix(path, "/security") ||
		strings.HasPrefix(path, "/statements") ||
		strings.HasPrefix(path, "/statement-disputes") ||
		strings.HasPrefix(path, "/subscriptions") ||
		strings.HasPrefix(path, "/redemption-codes") ||
		strings.HasPrefix(path, "/task-plugins") ||
		strings.HasPrefix(path, "/request-processing") ||
		strings.HasPrefix(path, "/system-info") ||
		strings.HasPrefix(path, "/chat") {
		return true
	}
	return false
}
