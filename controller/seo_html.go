package controller

import (
	"bytes"
	"embed"
	"encoding/json"
	"html"
	"net/http"
	"net/url"
	"regexp"
	"strings"
	"sync"
	"unicode/utf8"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"
	"github.com/gin-gonic/gin"
)

type seoPageCopy struct {
	Title       string `json:"title"`
	Description string `json:"description"`
}

type seoLocaleCopy struct {
	Home             seoPageCopy `json:"home"`
	Capabilities     seoPageCopy `json:"capabilities"`
	Docs             seoPageCopy `json:"docs"`
	Pricing          seoPageCopy `json:"pricing"`
	Contact          seoPageCopy `json:"contact"`
	Privacy          seoPageCopy `json:"privacy"`
	Terms            seoPageCopy `json:"terms"`
	OGImageAlt       string      `json:"ogImageAlt"`
	BreadcrumbHome   string      `json:"breadcrumbHome"`
	BreadcrumbDocs   string      `json:"breadcrumbDocs"`
	CapTitleSuffix   string      `json:"capTitleSuffix"`
	CapTitleFallback string      `json:"capTitleFallback"`
	CapDescSuffix    string      `json:"capDescSuffix"`
	CapDescFallback  string      `json:"capDescFallback"`
}

type seoCopyBundle struct {
	Locales       []string                 `json:"locales"`
	DefaultLocale string                   `json:"defaultLocale"`
	OGImagePath   string                   `json:"ogImagePath"`
	OGImageWidth  int                      `json:"ogImageWidth"`
	OGImageHeight int                      `json:"ogImageHeight"`
	SiteName      string                   `json:"siteName"`
	OGLocales     map[string]string        `json:"ogLocales"`
	Pages         map[string]seoLocaleCopy `json:"pages"`
}

var (
	seoCopyMu sync.RWMutex
	seoCopy   = defaultSEOCopyBundle()

	reHTMLTag    = regexp.MustCompile(`(?i)<html[^>]*>`)
	reTitleTag   = regexp.MustCompile(`(?is)<title>.*?</title>`)
	reMetaTitle  = regexp.MustCompile(`(?is)<meta\s+name="title"[^>]*>\s*`)
	reMetaDesc   = regexp.MustCompile(`(?is)<meta\s+name="description"[^>]*>\s*`)
	reMDLink     = regexp.MustCompile(`\[([^\]]+)\]\([^\)]+\)`)
	reMDCode     = regexp.MustCompile("`([^`]+)`")
	reMDFormat   = regexp.MustCompile(`[*_~#>]+`)
	reWhitespace = regexp.MustCompile(`\s+`)
)

func defaultSEOCopyBundle() seoCopyBundle {
	en := seoLocaleCopy{
		Home:             seoPageCopy{Title: "Nocto AI Capabilities API for Video, Image and Audio", Description: "Integrate Nocto AI capabilities for video, image and audio through one unified API. Explore transparent pricing and docs."},
		Capabilities:     seoPageCopy{Title: "AI Capabilities Catalog for Video, Audio & Image — NOCTO", Description: "Browse production AI capabilities on Nocto: video watermark removal, 4K upscaling, audio transcription and moderation."},
		Docs:             seoPageCopy{Title: "NOCTO API Documentation: Quick Start, Guides & Reference", Description: "Complete developer documentation for the Nocto API. Learn authentication, async task polling, CLI, MCP and capability usage."},
		Pricing:          seoPageCopy{Title: "NOCTO API Pricing: Pay-As-You-Go Rates for AI Capabilities", Description: "Transparent USD pay-as-you-go pricing for every Nocto AI capability. Review per-call and per-second rates clearly."},
		Contact:          seoPageCopy{Title: "Contact NOCTO Support & Enterprise API Integration Team", Description: "Reach the Nocto team for technical support, custom API volume limits, billing questions and enterprise integration inquiries."},
		Privacy:          seoPageCopy{Title: "NOCTO Privacy Policy: API Data Handling & Retention Rules", Description: "Read the Nocto Privacy Policy covering account security, API request logs, 72-hour media retention and user data protection."},
		Terms:            seoPageCopy{Title: "NOCTO Terms of Service: API Usage, Billing & Policies", Description: "Review the Nocto Terms of Service detailing acceptable API usage, prepaid USD wallet billing, rate limits and service terms."},
		OGImageAlt:       "NOCTO — Unified AI Capabilities API for Video, Image and Audio",
		BreadcrumbHome:   "Home",
		BreadcrumbDocs:   "API Docs",
		CapTitleSuffix:   "API Docs — NOCTO",
		CapTitleFallback: "AI Capability API Documentation & Reference — NOCTO",
		CapDescSuffix:    "Read API parameters, pricing and code examples on NOCTO.",
		CapDescFallback:  "Explore API parameters, transparent USD pricing, async workflow and code examples for this capability on NOCTO.",
	}
	return seoCopyBundle{
		Locales:       publicLocales,
		DefaultLocale: "en",
		OGImagePath:   "/og-nocto.png",
		OGImageWidth:  1200,
		OGImageHeight: 630,
		SiteName:      "NOCTO",
		OGLocales: map[string]string{
			"en":    "en_US",
			"zh-TW": "zh_TW",
			"ja":    "ja_JP",
			"fr":    "fr_FR",
			"ru":    "ru_RU",
			"vi":    "vi_VN",
			"es":    "es_ES",
		},
		Pages: map[string]seoLocaleCopy{"en": en},
	}
}

func LoadSEOCopy(fsys embed.FS) {
	raw, err := fsys.ReadFile("web/dist/seo-copy.json")
	if err != nil {
		return
	}
	var loaded seoCopyBundle
	if err := json.Unmarshal(raw, &loaded); err != nil {
		common.SysError(common.LogText("failed to parse web/dist/seo-copy.json: %v", err))
		return
	}
	if len(loaded.Pages) == 0 {
		return
	}
	seoCopyMu.Lock()
	seoCopy = loaded
	seoCopyMu.Unlock()
}

func currentSEOCopy() seoCopyBundle {
	seoCopyMu.RLock()
	defer seoCopyMu.RUnlock()
	return seoCopy
}

func localeCopyFor(bundle seoCopyBundle, locale string) seoLocaleCopy {
	if c, ok := bundle.Pages[locale]; ok {
		return c
	}
	return bundle.Pages["en"]
}

func stripMarkdownPlain(raw string) string {
	s := reMDLink.ReplaceAllString(raw, "$1")
	s = reMDCode.ReplaceAllString(s, "$1")
	s = reMDFormat.ReplaceAllString(s, " ")
	s = reWhitespace.ReplaceAllString(strings.TrimSpace(s), " ")
	return s
}

func isCJKLocale(locale string) bool {
	return locale == "zh-TW" || locale == "ja"
}

func truncateRunes(s string, max int, cjk bool) string {
	runes := []rune(s)
	if len(runes) <= max {
		return s
	}
	cut := string(runes[:max])
	if !cjk {
		if idx := strings.LastIndex(cut, " "); idx > max/2 {
			cut = cut[:idx]
		}
	}
	return strings.TrimRight(cut, " ,.;:-—–|·、，。")
}

func capabilityLocaleField(rawJSON string, locale string) string {
	values := map[string]string{}
	if strings.TrimSpace(rawJSON) != "" {
		_ = common.UnmarshalJsonStr(rawJSON, &values)
	}
	order := []string{locale, "en"}
	if locale == "zh-TW" {
		order = []string{"zh-TW", "en"}
	}
	for _, key := range order {
		if text := strings.TrimSpace(values[key]); text != "" {
			return text
		}
	}
	return ""
}

func sanitizePublicSEOText(text string, locale string) string {
	plain := stripMarkdownPlain(text)
	if plain == "" || containsUpstreamLeak(plain) {
		return ""
	}
	if locale == "zh-TW" {
		plain = strings.ReplaceAll(plain, "模型", "能力")
	}
	return plain
}

func buildCapabilitySEO(item *model.Capability, locale string, lc seoLocaleCopy) (string, string) {
	cjk := isCJKLocale(locale)
	name := sanitizePublicSEOText(capabilityLocaleField(item.NameI18n, locale), locale)
	if name == "" {
		name = item.PublicID
	}
	desc := sanitizePublicSEOText(capabilityLocaleField(item.DescriptionI18n, locale), locale)

	// Title
	title := name + " — " + lc.CapTitleSuffix
	maxTitle := 60
	if cjk {
		maxTitle = 38
	}
	if utf8.RuneCountInString(title) > maxTitle {
		avail := maxTitle - utf8.RuneCountInString(" — NOCTO")
		if avail < 12 {
			avail = 12
		}
		shortName := truncateRunes(name, avail, cjk)
		title = shortName + " — NOCTO"
	}
	if !cjk && utf8.RuneCountInString(title) < 50 {
		candidate := name + " — " + lc.CapTitleSuffix
		if utf8.RuneCountInString(candidate) < 50 {
			title = truncateRunes(candidate+" | AI Capability", 60, false)
		} else {
			title = candidate
		}
	}

	// Description
	minDesc, maxDesc := 80, 125
	if cjk {
		minDesc, maxDesc = 35, 75
	}
	if desc == "" {
		desc = lc.CapDescFallback
	}
	if utf8.RuneCountInString(desc) < minDesc && !strings.Contains(desc, lc.CapDescSuffix) {
		sep := " "
		if cjk {
			sep = ""
		}
		if !strings.HasSuffix(desc, ".") && !strings.HasSuffix(desc, "。") {
			if cjk {
				desc += "。"
			} else {
				desc += "."
			}
		}
		desc = desc + sep + lc.CapDescSuffix
	}
	if utf8.RuneCountInString(desc) > maxDesc {
		desc = truncateRunes(desc, maxDesc-1, cjk)
		if cjk {
			desc += "。"
		} else {
			desc += "."
		}
	}
	return title, desc
}

func RenderIndexHTML(c *gin.Context, index []byte) {
	c.Header("Cache-Control", "no-cache")
	rawPath := c.Request.URL.Path
	if rawPath == "" {
		rawPath = "/"
	}

	// Private / auth / console / error routes: 200 (or 404 for unknown) with noindex.
	if IsPrivateSPAPath(rawPath) {
		c.Header("X-Robots-Tag", "noindex, nofollow")
		out := injectNoindexHTML(index, "NOCTO")
		writeHTMLResponse(c, http.StatusOK, out)
		return
	}

	locale, internalPath, hasPrefix := splitLocalePrefix(rawPath)
	// Never allow /en prefix (already redirected in PublicPathRedirect, guard here too)
	if hasPrefix && locale == "en" {
		c.Header("X-Robots-Tag", "noindex, nofollow")
		out := injectNoindexHTML(index, "NOCTO")
		writeHTMLResponse(c, http.StatusNotFound, out)
		return
	}

	bundle := currentSEOCopy()
	lc := localeCopyFor(bundle, locale)
	origin := PublicSiteOrigin()
	if origin == "" {
		origin = strings.TrimRight(requestOrigin(c), "/")
	}

	var (
		title      string
		desc       string
		capName    string
		isDocsPage bool
		capPublic  string
	)

	switch {
	case internalPath == "/":
		title, desc = lc.Home.Title, lc.Home.Description
	case internalPath == "/capabilities":
		title, desc = lc.Capabilities.Title, lc.Capabilities.Description
	case internalPath == "/docs":
		title, desc = lc.Docs.Title, lc.Docs.Description
		isDocsPage = true
	case internalPath == "/pricing":
		title, desc = lc.Pricing.Title, lc.Pricing.Description
	case internalPath == "/contact":
		title, desc = lc.Contact.Title, lc.Contact.Description
	case internalPath == "/privacy":
		title, desc = lc.Privacy.Title, lc.Privacy.Description
	case internalPath == "/terms":
		title, desc = lc.Terms.Title, lc.Terms.Description
	case strings.HasPrefix(internalPath, "/docs/"):
		rawID := strings.TrimPrefix(internalPath, "/docs/")
		if rawID == "" || strings.Contains(rawID, "/") {
			c.Header("X-Robots-Tag", "noindex, nofollow")
			writeHTMLResponse(c, http.StatusNotFound, injectNoindexHTML(index, "NOCTO"))
			return
		}
		decodedID, err := url.PathUnescape(rawID)
		if err != nil || !isSafePublicCapabilityID(decodedID) {
			c.Header("X-Robots-Tag", "noindex, nofollow")
			writeHTMLResponse(c, http.StatusNotFound, injectNoindexHTML(index, "NOCTO"))
			return
		}
		item, dbErr := model.GetEnabledCapabilityByPublicID(decodedID)
		if dbErr != nil {
			common.SysError(common.LogText("seo capability lookup failed (%s): %v", decodedID, dbErr))
			c.Header("Retry-After", "60")
			c.Header("X-Robots-Tag", "noindex, nofollow")
			c.Header("Cache-Control", "no-store")
			writeHTMLResponse(c, http.StatusServiceUnavailable, injectNoindexHTML(index, "NOCTO"))
			return
		}
		if item == nil {
			c.Header("X-Robots-Tag", "noindex, nofollow")
			writeHTMLResponse(c, http.StatusNotFound, injectNoindexHTML(index, "NOCTO"))
			return
		}
		title, desc = buildCapabilitySEO(item, locale, lc)
		capName = sanitizePublicSEOText(capabilityLocaleField(item.NameI18n, locale), locale)
		if capName == "" {
			capName = item.PublicID
		}
		capPublic = url.PathEscape(item.PublicID)
		internalPath = "/docs/" + capPublic
		isDocsPage = true
	default:
		c.Header("X-Robots-Tag", "noindex, nofollow")
		writeHTMLResponse(c, http.StatusNotFound, injectNoindexHTML(index, "NOCTO"))
		return
	}

	canonicalURL := origin + localizePublicPath(locale, internalPath)
	ogImageURL := origin + bundle.OGImagePath
	ogLocale := bundle.OGLocales[locale]
	if ogLocale == "" {
		ogLocale = "en_US"
	}

	// Build JSON-LD graph
	graph := []map[string]any{
		{
			"@type": "Organization",
			"@id":   origin + "/#organization",
			"name":  bundle.SiteName,
			"url":   origin,
			"logo": map[string]any{
				"@type": "ImageObject",
				"url":   origin + "/logo.png",
			},
		},
		{
			"@type":      "WebSite",
			"@id":        origin + "/#website",
			"name":       bundle.SiteName,
			"url":        origin,
			"inLanguage": publicLocales,
			"publisher":  map[string]any{"@id": origin + "/#organization"},
		},
	}
	if isDocsPage {
		crumbs := []map[string]any{
			{
				"@type":    "ListItem",
				"position": 1,
				"name":     lc.BreadcrumbHome,
				"item":     origin + localizePublicPath(locale, "/"),
			},
			{
				"@type":    "ListItem",
				"position": 2,
				"name":     lc.BreadcrumbDocs,
				"item":     origin + localizePublicPath(locale, "/docs"),
			},
		}
		if capPublic != "" {
			crumbs = append(crumbs, map[string]any{
				"@type":    "ListItem",
				"position": 3,
				"name":     capName,
				"item":     canonicalURL,
			})
		}
		graph = append(graph, map[string]any{
			"@type":           "BreadcrumbList",
			"itemListElement": crumbs,
		})
	}
	jsonLDBytes, _ := json.Marshal(map[string]any{
		"@context": "https://schema.org",
		"@graph":   graph,
	})

	var head strings.Builder
	escTitle := html.EscapeString(title)
	escDesc := html.EscapeString(desc)
	escCanon := html.EscapeString(canonicalURL)
	escImg := html.EscapeString(ogImageURL)
	escAlt := html.EscapeString(lc.OGImageAlt)

	head.WriteString("<title>")
	head.WriteString(escTitle)
	head.WriteString("</title>\n")
	head.WriteString(`    <meta data-nocto-seo="1" name="description" content="`)
	head.WriteString(escDesc)
	head.WriteString("\" />\n")
	head.WriteString("    <meta data-nocto-seo=\"1\" name=\"robots\" content=\"index,follow\" />\n")
	head.WriteString(`    <link data-nocto-seo="1" rel="canonical" href="`)
	head.WriteString(escCanon)
	head.WriteString("\" />\n")

	for _, alt := range publicLocales {
		altHref := html.EscapeString(origin + localizePublicPath(alt, internalPath))
		head.WriteString(`    <link data-nocto-seo="1" rel="alternate" hreflang="`)
		head.WriteString(html.EscapeString(alt))
		head.WriteString(`" href="`)
		head.WriteString(altHref)
		head.WriteString("\" />\n")
	}
	xDefHref := html.EscapeString(origin + localizePublicPath("en", internalPath))
	head.WriteString(`    <link data-nocto-seo="1" rel="alternate" hreflang="x-default" href="`)
	head.WriteString(xDefHref)
	head.WriteString("\" />\n")

	head.WriteString("    <meta data-nocto-seo=\"1\" property=\"og:type\" content=\"website\" />\n")
	head.WriteString(`    <meta data-nocto-seo="1" property="og:site_name" content="`)
	head.WriteString(html.EscapeString(bundle.SiteName))
	head.WriteString("\" />\n")
	head.WriteString(`    <meta data-nocto-seo="1" property="og:title" content="`)
	head.WriteString(escTitle)
	head.WriteString("\" />\n")
	head.WriteString(`    <meta data-nocto-seo="1" property="og:description" content="`)
	head.WriteString(escDesc)
	head.WriteString("\" />\n")
	head.WriteString(`    <meta data-nocto-seo="1" property="og:url" content="`)
	head.WriteString(escCanon)
	head.WriteString("\" />\n")
	head.WriteString(`    <meta data-nocto-seo="1" property="og:locale" content="`)
	head.WriteString(html.EscapeString(ogLocale))
	head.WriteString("\" />\n")
	for _, alt := range publicLocales {
		if alt == locale {
			continue
		}
		if altOG := bundle.OGLocales[alt]; altOG != "" {
			head.WriteString(`    <meta data-nocto-seo="1" property="og:locale:alternate" content="`)
			head.WriteString(html.EscapeString(altOG))
			head.WriteString("\" />\n")
		}
	}
	head.WriteString(`    <meta data-nocto-seo="1" property="og:image" content="`)
	head.WriteString(escImg)
	head.WriteString("\" />\n")
	head.WriteString("    <meta data-nocto-seo=\"1\" property=\"og:image:width\" content=\"1200\" />\n")
	head.WriteString("    <meta data-nocto-seo=\"1\" property=\"og:image:height\" content=\"630\" />\n")
	head.WriteString("    <meta data-nocto-seo=\"1\" property=\"og:image:type\" content=\"image/png\" />\n")
	head.WriteString(`    <meta data-nocto-seo="1" property="og:image:alt" content="`)
	head.WriteString(escAlt)
	head.WriteString("\" />\n")

	head.WriteString("    <meta data-nocto-seo=\"1\" name=\"twitter:card\" content=\"summary_large_image\" />\n")
	head.WriteString(`    <meta data-nocto-seo="1" name="twitter:title" content="`)
	head.WriteString(escTitle)
	head.WriteString("\" />\n")
	head.WriteString(`    <meta data-nocto-seo="1" name="twitter:description" content="`)
	head.WriteString(escDesc)
	head.WriteString("\" />\n")
	head.WriteString(`    <meta data-nocto-seo="1" name="twitter:image" content="`)
	head.WriteString(escImg)
	head.WriteString("\" />\n")
	head.WriteString(`    <meta data-nocto-seo="1" name="twitter:image:alt" content="`)
	head.WriteString(escAlt)
	head.WriteString("\" />\n")
	head.WriteString(`    <script data-nocto-seo="1" id="nocto-jsonld" type="application/ld+json">`)
	head.Write(jsonLDBytes)
	head.WriteString("</script>")

	out := replaceHeadInIndex(index, locale, head.String())
	writeHTMLResponse(c, http.StatusOK, out)
}

func injectNoindexHTML(index []byte, title string) []byte {
	block := "<title>" + html.EscapeString(title) + "</title>\n" +
		`    <meta data-nocto-seo="1" name="robots" content="noindex,nofollow" />`
	return replaceHeadInIndex(index, "en", block)
}

func replaceHeadInIndex(index []byte, lang string, seoBlock string) []byte {
	s := string(bytes.Clone(index))
	s = reHTMLTag.ReplaceAllLiteralString(s, `<html lang="`+html.EscapeString(lang)+`">`)
	s = reMetaTitle.ReplaceAllString(s, "")
	s = reMetaDesc.ReplaceAllString(s, "")
	if reTitleTag.MatchString(s) {
		s = reTitleTag.ReplaceAllLiteralString(s, seoBlock)
	} else if idx := strings.Index(strings.ToLower(s), "</head>"); idx >= 0 {
		s = s[:idx] + "\n    " + seoBlock + "\n  " + s[idx:]
	}
	return []byte(s)
}

func writeHTMLResponse(c *gin.Context, status int, body []byte) {
	c.Header("Content-Type", "text/html; charset=utf-8")
	if c.Request.Method == http.MethodHead {
		c.Status(status)
		return
	}
	c.Data(status, "text/html; charset=utf-8", body)
}
