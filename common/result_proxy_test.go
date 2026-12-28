package common

import (
	"crypto/aes"
	"crypto/cipher"
	"encoding/base64"
	"encoding/hex"
	"strings"
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

const (
	testResultProxyBase   = "https://dl.noctoapi.com"
	testResultProxySecret = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef"
)

func TestRewriteResultURLRoundTripAndPassthrough(t *testing.T) {
	rawURL := "https://oss.example.com/path/clip.mp4?sig=abc"

	t.Run("empty config returns original", func(t *testing.T) {
		t.Setenv("RESULT_PROXY_BASE_URL", "")
		t.Setenv("RESULT_PROXY_SECRET", "")
		t.Setenv("RESULT_PROXY_TTL_SECONDS", "")
		assert.Equal(t, rawURL, RewriteResultURL(rawURL))
		assert.Equal(t, "", RewriteResultURL(""))
		assert.Equal(t, "ftp://oss.example.com/clip.mp4", RewriteResultURL("ftp://oss.example.com/clip.mp4"))
	})

	t.Run("invalid secret returns original", func(t *testing.T) {
		t.Setenv("RESULT_PROXY_BASE_URL", testResultProxyBase+"/")
		t.Setenv("RESULT_PROXY_SECRET", "not-a-valid-key")
		assert.Equal(t, rawURL, RewriteResultURL(rawURL))
	})

	t.Run("encrypts url expiry and filename", func(t *testing.T) {
		t.Setenv("RESULT_PROXY_BASE_URL", testResultProxyBase+"/")
		t.Setenv("RESULT_PROXY_SECRET", testResultProxySecret)
		t.Setenv("RESULT_PROXY_TTL_SECONDS", "3600")

		before := time.Now().Unix()
		rewritten := RewriteResultURL(rawURL)
		after := time.Now().Unix()

		require.True(t, strings.HasPrefix(rewritten, testResultProxyBase+"/r/"))
		require.True(t, strings.HasSuffix(rewritten, "/clip.mp4"))
		assert.NotContains(t, rewritten, "=")

		token := strings.TrimPrefix(rewritten, testResultProxyBase+"/r/")
		token, _, _ = strings.Cut(token, "/")
		payload := decryptResultProxyToken(t, token)
		assert.Equal(t, rawURL, payload.U)
		assert.GreaterOrEqual(t, payload.E, before+3600)
		assert.LessOrEqual(t, payload.E, after+3600)

		assert.Equal(t, rewritten, RewriteResultURL(rewritten))
	})

	t.Run("unsafe name omits filename suffix", func(t *testing.T) {
		t.Setenv("RESULT_PROXY_BASE_URL", testResultProxyBase)
		t.Setenv("RESULT_PROXY_SECRET", testResultProxySecret)
		t.Setenv("RESULT_PROXY_TTL_SECONDS", "")

		rewritten := RewriteResultURL("https://oss.example.com/download?id=1")
		require.True(t, strings.HasPrefix(rewritten, testResultProxyBase+"/r/"))
		assert.NotContains(t, strings.TrimPrefix(rewritten, testResultProxyBase+"/r/"), "/")
	})

	t.Run("json walk rewrites nested urls", func(t *testing.T) {
		t.Setenv("RESULT_PROXY_BASE_URL", testResultProxyBase)
		t.Setenv("RESULT_PROXY_SECRET", testResultProxySecret)
		t.Setenv("RESULT_PROXY_TTL_SECONDS", "86400")

		raw := []byte(`{"url":"https://cdn.example.com/out.webm","text":"keep","nested":[{"audio":"https://cdn.example.com/a.mp3"}]}`)
		rewritten := RewriteResultURLsJSON(raw)
		var payload map[string]any
		require.NoError(t, Unmarshal(rewritten, &payload))
		assert.Equal(t, "keep", payload["text"])
		assert.True(t, strings.HasPrefix(payload["url"].(string), testResultProxyBase+"/r/"))
		assert.True(t, strings.HasSuffix(payload["url"].(string), "/out.webm"))
		nested := payload["nested"].([]any)[0].(map[string]any)
		assert.True(t, strings.HasPrefix(nested["audio"].(string), testResultProxyBase+"/r/"))
		assert.True(t, strings.HasSuffix(nested["audio"].(string), "/a.mp3"))
	})
}

func decryptResultProxyToken(t *testing.T, token string) resultProxyPayload {
	t.Helper()
	wire, err := base64.RawURLEncoding.DecodeString(token)
	require.NoError(t, err)
	require.Greater(t, len(wire), resultProxyNonceSize)

	key, err := hex.DecodeString(testResultProxySecret)
	require.NoError(t, err)
	block, err := aes.NewCipher(key)
	require.NoError(t, err)
	gcm, err := cipher.NewGCM(block)
	require.NoError(t, err)

	plain, err := gcm.Open(nil, wire[:resultProxyNonceSize], wire[resultProxyNonceSize:], nil)
	require.NoError(t, err)

	var payload resultProxyPayload
	require.NoError(t, Unmarshal(plain, &payload))
	return payload
}
