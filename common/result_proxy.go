package common

import (
	"crypto/aes"
	"crypto/cipher"
	"crypto/rand"
	"encoding/base64"
	"encoding/hex"
	"net/url"
	"os"
	"path"
	"strconv"
	"strings"
	"time"
)

const (
	resultProxyDefaultTTLSeconds = 86400
	resultProxyNonceSize         = 12
	resultProxyMaxFilenameLen    = 80
	resultProxySecretHexLen      = 64
)

var resultProxySafeExtensions = map[string]struct{}{
	".mp4": {}, ".mov": {}, ".webm": {}, ".mkv": {},
	".png": {}, ".jpg": {}, ".jpeg": {}, ".webp": {}, ".gif": {},
	".mp3": {}, ".wav": {}, ".m4a": {}, ".aac": {}, ".flac": {},
	".srt": {}, ".vtt": {}, ".ass": {},
	".txt": {}, ".json": {}, ".zip": {},
}

type resultProxyPayload struct {
	U string `json:"u"`
	E int64  `json:"e"`
}

// RewriteResultURL wraps a raw upstream download URL in a stateless
// AES-256-GCM token served by RESULT_PROXY_BASE_URL. Empty or invalid
// proxy config, a non-HTTP URL, or a URL that already uses the proxy
// base returns the original value unchanged.
func RewriteResultURL(rawURL string) string {
	if rawURL == "" {
		return rawURL
	}
	baseURL, key, ttlSeconds, ok := resultProxyConfig()
	if !ok {
		return rawURL
	}
	if !strings.HasPrefix(rawURL, "http://") && !strings.HasPrefix(rawURL, "https://") {
		return rawURL
	}
	if strings.HasPrefix(rawURL, baseURL) {
		return rawURL
	}

	plaintext, err := Marshal(resultProxyPayload{
		U: rawURL,
		E: time.Now().Unix() + ttlSeconds,
	})
	if err != nil {
		return rawURL
	}
	block, err := aes.NewCipher(key)
	if err != nil {
		return rawURL
	}
	gcm, err := cipher.NewGCM(block)
	if err != nil {
		return rawURL
	}
	nonce := make([]byte, resultProxyNonceSize)
	if _, err := rand.Read(nonce); err != nil {
		return rawURL
	}
	wire := make([]byte, 0, len(nonce)+len(plaintext)+gcm.Overhead())
	wire = append(wire, nonce...)
	wire = gcm.Seal(wire, nonce, plaintext, nil)
	token := base64.RawURLEncoding.EncodeToString(wire)
	rewritten := baseURL + "/r/" + token
	if filename := resultProxySafeFilename(rawURL); filename != "" {
		rewritten += "/" + filename
	}
	return rewritten
}

// RewriteResultURLs walks JSON-like values and rewrites every HTTP(S)
// URL string. Maps and slices are copied so stored task data stays raw.
func RewriteResultURLs(value any) any {
	if _, _, _, ok := resultProxyConfig(); !ok {
		return value
	}
	return rewriteResultURLs(value)
}

func rewriteResultURLs(value any) any {
	switch typed := value.(type) {
	case string:
		return RewriteResultURL(typed)
	case map[string]any:
		rewritten := make(map[string]any, len(typed))
		for key, item := range typed {
			rewritten[key] = rewriteResultURLs(item)
		}
		return rewritten
	case []any:
		rewritten := make([]any, len(typed))
		for i := range typed {
			rewritten[i] = rewriteResultURLs(typed[i])
		}
		return rewritten
	default:
		return value
	}
}

// RewriteResultURLsJSON rewrites HTTP(S) URLs inside a JSON document.
// Invalid JSON is returned unchanged.
func RewriteResultURLsJSON(raw []byte) []byte {
	if len(raw) == 0 {
		return raw
	}
	if _, _, _, ok := resultProxyConfig(); !ok {
		return raw
	}
	var value any
	if err := Unmarshal(raw, &value); err != nil {
		return raw
	}
	encoded, err := Marshal(RewriteResultURLs(value))
	if err != nil {
		return raw
	}
	return encoded
}

func resultProxyConfig() (string, []byte, int64, bool) {
	baseURL := strings.TrimRight(strings.TrimSpace(os.Getenv("RESULT_PROXY_BASE_URL")), "/")
	secretHex := strings.TrimSpace(os.Getenv("RESULT_PROXY_SECRET"))
	if baseURL == "" || secretHex == "" {
		return "", nil, 0, false
	}
	if len(secretHex) != resultProxySecretHexLen {
		return "", nil, 0, false
	}
	key, err := hex.DecodeString(secretHex)
	if err != nil || len(key) != 32 {
		return "", nil, 0, false
	}
	ttlSeconds := int64(resultProxyDefaultTTLSeconds)
	if rawTTL := strings.TrimSpace(os.Getenv("RESULT_PROXY_TTL_SECONDS")); rawTTL != "" {
		parsed, parseErr := strconv.ParseInt(rawTTL, 10, 64)
		if parseErr == nil && parsed > 0 {
			ttlSeconds = parsed
		}
	}
	return baseURL, key, ttlSeconds, true
}

func resultProxySafeFilename(rawURL string) string {
	parsed, err := url.Parse(rawURL)
	if err != nil {
		return ""
	}
	base := path.Base(parsed.Path)
	if base == "." || base == "/" || base == "" {
		return ""
	}
	ext := strings.ToLower(path.Ext(base))
	if _, ok := resultProxySafeExtensions[ext]; !ok {
		return ""
	}
	var builder strings.Builder
	builder.Grow(len(base))
	for i := 0; i < len(base); i++ {
		c := base[i]
		if (c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z') || (c >= '0' && c <= '9') || c == '.' || c == '_' || c == '-' {
			builder.WriteByte(c)
		}
	}
	filename := builder.String()
	if filename == "" || filename == "." || filename == ".." {
		return ""
	}
	if _, ok := resultProxySafeExtensions[strings.ToLower(path.Ext(filename))]; !ok {
		return ""
	}
	if len(filename) > resultProxyMaxFilenameLen {
		filename = filename[:resultProxyMaxFilenameLen]
		if _, ok := resultProxySafeExtensions[strings.ToLower(path.Ext(filename))]; !ok {
			return ""
		}
	}
	return filename
}
